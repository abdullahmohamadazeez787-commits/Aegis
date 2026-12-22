import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  AudioPlayer,
  AudioPlayerStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnection,
  VoiceConnectionStatus,
  type DiscordGatewayAdapterCreator,
  type DiscordGatewayAdapterLibraryMethods,
} from '@discordjs/voice';
import type { BotVoiceGuild, MusicAudioFilter, MusicTrack } from '../types/cloud.ts';

export interface DiscordVoiceSession {
  botId: string;
  guildId: string;
  channelId: string;
  channelName?: string;
  guildName?: string;
  stay247: boolean;
  connection: VoiceConnection;
  player: AudioPlayer;
  ffmpegProc: ChildProcess | null;
  currentResource: ReturnType<typeof createAudioResource> | null;
  currentTrack: MusicTrack | null;
  audioFilter: MusicAudioFilter;
  activeOffsetSec: number;
  startedAtMs: number;
  pausedAtMs: number | null;
  onLog?: (msg: string) => void;
}

export interface DiscordGatewayRegistry {
  guildVoiceStates: Map<string, Map<string, string>>; // guildId -> (userId -> channelId)
  guildVoiceMeta: Map<string, BotVoiceGuild>; // guildId -> { guildId, guildName, voiceChannels }
  guildMembersCache: Map<string, Set<string>>; // guildId -> Set<userId>
  voiceAdapters: Map<string, DiscordGatewayAdapterLibraryMethods>;
  sendGatewayPayload: (payload: unknown) => void;
}

const activeVoiceSessions = new Map<string, DiscordVoiceSession>();
const pendingVoiceJoins = new Map<
  string,
  Promise<{ ok: boolean; channelName?: string; guildName?: string; error?: string }>
>();
const MUSIC_CACHE_DIR = path.join(os.tmpdir(), 'iraq-music-cache');

function getCachedMp3PathIfReady(streamUrl: string): string | null {
  if (!streamUrl.includes('.m3u8')) return null;
  try {
    const key = crypto.createHash('sha256').update(streamUrl).digest('hex').slice(0, 24);
    const mp3Path = path.join(MUSIC_CACHE_DIR, `${key}.mp3`);
    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 4096) {
      return mp3Path;
    }
  } catch {
    // ignore cache lookup error
  }
  return null;
}

export function getVoiceSession(botId: string): DiscordVoiceSession | undefined {
  return activeVoiceSessions.get(botId);
}

export function getVoicePlaybackPositionSec(botId: string): number {
  const session = activeVoiceSessions.get(botId);
  if (!session || !session.currentTrack || !session.startedAtMs) return 0;
  const now = session.pausedAtMs ?? Date.now();
  const elapsedSinceStart = Math.max(0, (now - session.startedAtMs) / 1000);
  const total = Math.floor(session.activeOffsetSec + elapsedSinceStart);
  return Math.max(0, Math.min(session.currentTrack.durationSec || total, total));
}

export function killVoiceFfmpeg(session: DiscordVoiceSession | undefined) {
  if (!session?.ffmpegProc) return;
  try {
    session.ffmpegProc.kill('SIGKILL');
  } catch {
    // ignore process termination errors
  }
  session.ffmpegProc = null;
}

export function disconnectBotVoice(botId: string) {
  const existing = activeVoiceSessions.get(botId);
  if (!existing) return;
  killVoiceFfmpeg(existing);
  try {
    existing.player.stop(true);
  } catch {
    // ignore
  }
  try {
    if (existing.connection.state.status !== VoiceConnectionStatus.Destroyed) {
      existing.connection.destroy();
    }
  } catch {
    // ignore
  }
  activeVoiceSessions.delete(botId);
}

export function setVoiceVolume(botId: string, volumePct: number) {
  const session = activeVoiceSessions.get(botId);
  if (!session?.currentResource?.volume) return;
  const vol = Math.max(0, Math.min(2, volumePct / 100));
  session.currentResource.volume.setVolume(vol);
}

export function pauseBotVoice(botId: string): boolean {
  const session = activeVoiceSessions.get(botId);
  if (!session) return false;
  if (session.pausedAtMs === null) {
    session.pausedAtMs = Date.now();
  }
  return session.player.pause();
}

export function resumeBotVoice(botId: string): boolean {
  const session = activeVoiceSessions.get(botId);
  if (!session) return false;
  if (session.pausedAtMs !== null) {
    session.activeOffsetSec = getVoicePlaybackPositionSec(botId);
    session.startedAtMs = Date.now();
    session.pausedAtMs = null;
  }
  return session.player.unpause();
}

export function stopBotVoicePlayback(botId: string) {
  const session = activeVoiceSessions.get(botId);
  if (!session) return;
  killVoiceFfmpeg(session);
  session.currentTrack = null;
  session.activeOffsetSec = 0;
  session.startedAtMs = 0;
  session.pausedAtMs = null;
  try {
    session.player.stop(true);
  } catch {
    // ignore
  }
}

function resolveFfmpegAudioFilter(filter: MusicAudioFilter): string | null {
  switch (filter) {
    case 'bassboost':
      return 'bass=g=10:f=110:w=0.6';
    case 'nightcore':
      return 'asetrate=48000*1.2,aresample=48000';
    case 'vaporwave':
      return 'asetrate=48000*0.85,aresample=48000';
    case '8d':
      return 'apulsator=hz=0.125';
    default:
      return null;
  }
}

function launchTrackStreamOnReadySession(
  botId: string,
  session: DiscordVoiceSession,
  track: MusicTrack,
  volumePct: number,
  onTrackFinished: () => void,
  onError?: (err: string) => void,
  options?: {
    startOffsetSec?: number;
    filter?: MusicAudioFilter;
  }
) {
  if (session.connection.state.status === VoiceConnectionStatus.Destroyed) return;

  killVoiceFfmpeg(session);
  try {
    session.player.stop(true);
  } catch {
    // ignore
  }

  const offsetSec = Math.max(0, Math.floor(options?.startOffsetSec ?? 0));
  const activeFilter = options?.filter ?? session.audioFilter ?? 'off';
  session.audioFilter = activeFilter;
  session.currentTrack = track;
  session.activeOffsetSec = offsetSec;
  session.startedAtMs = 0;
  session.pausedAtMs = null;

  const localCachedMp3 = getCachedMp3PathIfReady(track.streamUrl);
  const inputSource = localCachedMp3 || track.streamUrl;
  const isRemote = /^https?:\/\//i.test(inputSource);
  const isHls = !localCachedMp3 && inputSource.includes('.m3u8');

  const ffmpegArgs: string[] = [];
  if (isRemote) {
    ffmpegArgs.push(
      '-user_agent',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      '-reconnect',
      '1',
      '-reconnect_streamed',
      '1',
      '-reconnect_delay_max',
      '5'
    );
    if (!isHls) {
      ffmpegArgs.push('-fflags', '+discardcorrupt');
    }
  }
  ffmpegArgs.push('-i', inputSource);
  // Placing -ss after -i guarantees seeking works reliably across HLS (.m3u8), AAC (.m4a), and MP3
  if (offsetSec > 0) {
    ffmpegArgs.push('-ss', String(offsetSec));
  }
  ffmpegArgs.push('-vn', '-loglevel', 'error');

  const af = resolveFfmpegAudioFilter(activeFilter);
  if (af) {
    ffmpegArgs.push('-af', af);
  }

  ffmpegArgs.push('-f', 's16le', '-ar', '48000', '-ac', '2', 'pipe:1');

  const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
  session.ffmpegProc = ffmpeg;

  let finishedOnce = false;
  let startedPlayingLogged = false;
  let decodedBytes = 0;
  let healthTimer: ReturnType<typeof setTimeout> | null = null;

  ffmpeg.stdout.on('data', (chunk: Buffer) => {
    decodedBytes += chunk.length;
  });

  ffmpeg.stderr.on('data', (chunk) => {
    const msg = chunk.toString().trim();
    if (msg && onError) {
      onError(msg.slice(0, 180));
    }
  });

  ffmpeg.on('error', (err) => {
    if (onError) onError(err.message);
  });

  ffmpeg.on('close', (code) => {
    if (decodedBytes === 0 && code !== 0 && code !== null && onError) {
      onError(`Audio decoder exited with code ${code} for "${track.title}".`);
    }
  });

  const resource = createAudioResource(ffmpeg.stdout, {
    inputType: StreamType.Raw,
    inlineVolume: true,
  });
  resource.volume?.setVolume(Math.max(0, Math.min(2, volumePct / 100)));
  session.currentResource = resource;

  session.connection.subscribe(session.player);
  session.player.play(resource);

  const handleState = (oldState: { status: AudioPlayerStatus }, newState: { status: AudioPlayerStatus }) => {
    if (!startedPlayingLogged && newState.status === AudioPlayerStatus.Playing) {
      startedPlayingLogged = true;
      session.startedAtMs = Date.now();
      session.onLog?.(
        `[Voice-Audio] Playing live in #${session.channelName}: "${track.title}"${localCachedMp3 ? ' (Cached MP3)' : ''}`
      );
      healthTimer = setTimeout(() => {
        if (session.ffmpegProc !== ffmpeg) return;
        const connState = session.connection.state as unknown as {
          status?: string;
          networking?: {
            state?: {
              code?: number;
              dave?: { protocolVersion?: number; session?: { ready?: boolean } };
              connectionData?: { packetsPlayed?: number; speaking?: boolean; encryptionMode?: string };
            };
          };
        };
        const nwState = connState?.networking?.state;
        const pkts = nwState?.connectionData?.packetsPlayed ?? 0;
        const daveVer = nwState?.dave?.protocolVersion ?? 0;
        const daveReady = Boolean(nwState?.dave?.session?.ready);
        session.onLog?.(
          `[Voice-Stream] status=${connState?.status} nw=${nwState?.code ?? '?'} pkts=${pkts} speaking=${Boolean(nwState?.connectionData?.speaking)} dave=v${daveVer}(${daveReady ? 'ready' : 'pending'}) pcm=${decodedBytes}B`
        );
      }, 2200);
    }
    if (
      oldState.status !== AudioPlayerStatus.Idle &&
      newState.status === AudioPlayerStatus.Idle &&
      !finishedOnce
    ) {
      finishedOnce = true;
      if (healthTimer) clearTimeout(healthTimer);
      session.player.off('stateChange', handleState);
      if (session.ffmpegProc === ffmpeg) {
        killVoiceFfmpeg(session);
        if (decodedBytes > 0) {
          onTrackFinished();
        } else {
          onError?.(`Stream ended before audio frames decoded for "${track.title}".`);
        }
      }
    }
  };
  session.player.on('stateChange', handleState);
}

export function streamTrackToVoice(
  botId: string,
  track: MusicTrack,
  volumePct: number,
  onTrackFinished: () => void,
  onError?: (err: string) => void,
  options?: {
    startOffsetSec?: number;
    filter?: MusicAudioFilter;
  }
): boolean {
  const session = activeVoiceSessions.get(botId);
  if (!session || session.connection.state.status === VoiceConnectionStatus.Destroyed) {
    return false;
  }

  if (session.connection.state.status !== VoiceConnectionStatus.Ready) {
    session.onLog?.(
      `[Voice-Wait] Connection is ${session.connection.state.status}; waiting for Ready before streaming "${track.title}"...`
    );
    if (session.connection.state.status === VoiceConnectionStatus.Disconnected) {
      try {
        session.connection.rejoin();
      } catch {
        // ignore rejoin attempt error
      }
    }
    void entersState(session.connection, VoiceConnectionStatus.Ready, 10_000)
      .then(() => {
        if (activeVoiceSessions.get(botId) === session && session.currentTrack?.id === track.id) {
          launchTrackStreamOnReadySession(botId, session, track, volumePct, onTrackFinished, onError, options);
        }
      })
      .catch(() => {
        onError?.(`Voice connection was not Ready (state=${session.connection.state.status}) for "${track.title}".`);
      });
    session.currentTrack = track;
    session.activeOffsetSec = Math.max(0, Math.floor(options?.startOffsetSec ?? 0));
    session.startedAtMs = 0;
    session.pausedAtMs = null;
    return true;
  }

  launchTrackStreamOnReadySession(botId, session, track, volumePct, onTrackFinished, onError, options);
  return true;
}

export async function connectToDiscordVoiceChannel(params: {
  botId: string;
  guildId: string;
  channelId: string;
  stay247: boolean;
  registry: DiscordGatewayRegistry;
  onLog?: (msg: string) => void;
  onDisconnectedUnexpectedly?: () => void;
}): Promise<{ ok: boolean; channelName?: string; guildName?: string; error?: string }> {
  const { botId, guildId, channelId, stay247, registry, onLog, onDisconnectedUnexpectedly } = params;

  const inflight = pendingVoiceJoins.get(botId);
  if (inflight) {
    const prevRes = await inflight.catch(() => null);
    const current = activeVoiceSessions.get(botId);
    if (
      prevRes?.ok &&
      current &&
      current.guildId === guildId &&
      current.channelId === channelId &&
      current.connection.state.status === VoiceConnectionStatus.Ready
    ) {
      return prevRes;
    }
  }

  const existing = activeVoiceSessions.get(botId);
  if (
    existing &&
    existing.guildId === guildId &&
    existing.channelId === channelId &&
    existing.connection.state.status !== VoiceConnectionStatus.Destroyed
  ) {
    existing.stay247 = stay247;
    if (existing.connection.state.status === VoiceConnectionStatus.Ready) {
      existing.connection.subscribe(existing.player);
      registry.sendGatewayPayload({
        op: 4,
        d: {
          guild_id: guildId,
          channel_id: channelId,
          self_mute: false,
          self_deaf: true,
        },
      });
      return { ok: true, channelName: existing.channelName, guildName: existing.guildName };
    }
    try {
      await entersState(existing.connection, VoiceConnectionStatus.Ready, 4_500);
      existing.connection.subscribe(existing.player);
      return { ok: true, channelName: existing.channelName, guildName: existing.guildName };
    } catch {
      // Stale non-ready voice connection; fall through to destroy & recreate cleanly
    }
  }

  const joinWork = (async (): Promise<{ ok: boolean; channelName?: string; guildName?: string; error?: string }> => {
    disconnectBotVoice(botId);

    const guildMeta = registry.guildVoiceMeta.get(guildId);
    const channelName =
      guildMeta?.voiceChannels.find((vc) => vc.id === channelId)?.name || channelId;
    const guildName = guildMeta?.guildName || guildId;

    const adapterCreator: DiscordGatewayAdapterCreator = (methods) => {
      registry.voiceAdapters.set(guildId, methods);
      return {
        sendPayload(data: unknown) {
          registry.sendGatewayPayload(data);
          return true;
        },
        destroy() {
          registry.voiceAdapters.delete(guildId);
        },
      };
    };

    // Bot joins deafened (selfDeaf: true = does not hear users) and unmuted (selfMute: false = speaks/plays music)
    const connection = joinVoiceChannel({
      channelId,
      guildId,
      group: botId,
      adapterCreator,
      selfDeaf: true,
      selfMute: false,
      debug: true,
    });

    const player = createAudioPlayer({
      debug: true,
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Play,
      },
    });

    connection.subscribe(player);

    const session: DiscordVoiceSession = {
      botId,
      guildId,
      channelId,
      channelName,
      guildName,
      stay247,
      connection,
      player,
      ffmpegProc: null,
      currentResource: null,
      currentTrack: null,
      audioFilter: 'off',
      activeOffsetSec: 0,
      startedAtMs: 0,
      pausedAtMs: null,
      onLog,
    };

    connection.on(VoiceConnectionStatus.Ready, () => {
      connection.subscribe(player);
    });

    connection.on('debug', (msg) => {
      if (
        msg.includes('error') ||
        msg.includes('Error') ||
        msg.includes('Transition') ||
        msg.includes('Session') ||
        msg.includes('MLS') ||
        msg.includes('UDP') ||
        msg.includes('closed')
      ) {
        if (!msg.includes('Heartbeat')) {
          onLog?.(`[Voice-DBG] ${msg.slice(0, 140)}`);
        }
      }
    });

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        if (session.stay247) {
          if (onLog) onLog(`[Voice-24/7] Reconnecting to voice channel #${channelName}...`);
          if (onDisconnectedUnexpectedly) onDisconnectedUnexpectedly();
        } else {
          if (activeVoiceSessions.get(botId) === session) {
            disconnectBotVoice(botId);
          }
        }
      }
    });

    connection.on('error', (err) => {
      if (onLog) onLog(`[Voice] Connection error: ${err.message}`);
    });

    player.on('error', (err) => {
      if (onLog) onLog(`[Voice-Player] Error: ${err.message}`);
    });

    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
      connection.subscribe(player);
      activeVoiceSessions.set(botId, session);
      if (onLog) {
        onLog(
          `[Voice] Joined #${channelName} (${guildName}) [Self-Deafened · Audio Out Ready]${stay247 ? ' [24/7 Locked]' : ''}.`
        );
      }
      return { ok: true, channelName, guildName };
    } catch (err) {
      try {
        player.stop(true);
        if (connection.state.status !== VoiceConnectionStatus.Destroyed) {
          connection.destroy();
        }
      } catch {
        // ignore cleanup error
      }
      const msg =
        err instanceof Error ? err.message : 'Voice connection timeout (verify bot Connect & Speak permissions).';
      if (onLog) onLog(`[Voice] Failed to join #${channelName}: ${msg}`);
      return { ok: false, error: msg };
    }
  })();

  pendingVoiceJoins.set(botId, joinWork);
  try {
    return await joinWork;
  } finally {
    if (pendingVoiceJoins.get(botId) === joinWork) {
      pendingVoiceJoins.delete(botId);
    }
  }
}
