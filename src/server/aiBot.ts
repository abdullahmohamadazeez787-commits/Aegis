import { GoogleGenAI } from '@google/genai';
import type { BotAiConfig } from '../types/cloud.ts';

const IMAGE_MODELS = ['gemini-3.1-flash-lite-image', 'gemini-nano-banana-3'] as const;

const conversationMemory = new Map<
  string,
  Array<{ role: 'user' | 'model'; text: string }>
>();

function formatAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'AI service error');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number } };
    if (parsed?.error?.message) {
      return parsed.error.code === 503
        ? 'نموذج الذكاء الاصطناعي عليه ضغط مؤقت حالياً، يرجى المحاولة مرة أخرى خلال لحظات.'
        : parsed.error.message;
    }
  } catch {
    // plain message
  }
  return raw;
}

function isTransientAiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /503|UNAVAILABLE|high demand|overloaded|429|RESOURCE_EXHAUSTED/i.test(msg);
}

function getGeminiAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'iraq-cloud-bot',
      },
    },
  });
}

export function clearAiMemoryForScope(botId: string, scopeKey?: string) {
  if (scopeKey) {
    conversationMemory.delete(`${botId}:${scopeKey}`);
    return;
  }
  for (const k of conversationMemory.keys()) {
    if (k.startsWith(`${botId}:`)) {
      conversationMemory.delete(k);
    }
  }
}

export function getDefaultBotAiConfig(): BotAiConfig {
  return {
    enabledChannelIds: [],
    replyOnMention: true,
    replyOnReply: true,
    allowImageGen: true,
    replyLanguage: 'auto',
    personaPrompt:
      'You are an open, intelligent, creative, friendly AI companion in Discord. Answer questions clearly in the exact language the user writes (Arabic/Iraqi dialect/English), help with ideas, code, writing, summaries, translation, and everyday conversation naturally without robotic boilerplate.',
    imageStylePrompt: 'high quality, crisp lighting, detailed digital artwork',
    imageAspectRatio: '1:1',
    updatedAt: new Date().toISOString(),
  };
}

export function looksLikeImageGenerationRequest(text: string): { isImage: boolean; prompt: string } {
  const trimmed = text.trim();
  const prefixMatch = trimmed.match(
    /^(?:draw|generate\s+(?:an?\s+)?image(?:\s+of)?|create\s+(?:an?\s+)?image(?:\s+of)?|make\s+(?:an?\s+)?image(?:\s+of)?|ارسم|صمم\s+صورة|اصنع\s+صورة|سو[يي]?\s+صورة|اريد\s+صورة|تخيل)\s+(.+)/i
  );
  if (prefixMatch?.[1]) {
    return { isImage: true, prompt: prefixMatch[1].trim() };
  }
  return { isImage: false, prompt: trimmed };
}

export async function generateAiBotChatReply(input: {
  botId: string;
  botName: string;
  scopeKey: string;
  actorName: string;
  prompt: string;
  config?: BotAiConfig;
}): Promise<string> {
  const ai = getGeminiAiClient();
  const cfg = input.config || getDefaultBotAiConfig();
  const memKey = `${input.botId}:${input.scopeKey}`;
  const history = conversationMemory.get(memKey) || [];

  const langHint =
    cfg.replyLanguage === 'ar'
      ? 'Always respond primarily in natural Arabic.'
      : cfg.replyLanguage === 'en'
        ? 'Always respond primarily in natural English.'
        : 'Respond in the same language as the user message (Arabic if Arabic, English if English).';

  const systemInstruction = [
    `Your Discord bot display name is "${input.botName}".`,
    cfg.personaPrompt || getDefaultBotAiConfig().personaPrompt,
    langHint,
    'Keep Discord responses clear, engaging, and reasonably concise (under 1800 characters unless detailed code is asked).',
  ].join('\n');

  const contents = [
    ...history.slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: `${input.actorName}: ${input.prompt}` }],
    },
  ];

  let lastErr: unknown;
  let replyText = '';
  const attempts: string[] = ['gemini-4-hydrogen', 'gemini-4-hydrogen', 'gemini-4-neon'];
  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
        },
      });
      replyText = (response.text || '').trim();
      if (replyText) break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      if (model !== 'gemini-4-hydrogen' && /limit:\s*0/i.test(msg)) {
        continue;
      }
      lastErr = err;
      if (!isTransientAiError(err)) {
        throw new Error(formatAiError(err));
      }
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }

  if (!replyText) {
    throw new Error(lastErr ? formatAiError(lastErr) : 'AI model returned an empty reply.');
  }

  const nextHistory = [
    ...history,
    { role: 'user' as const, text: `${input.actorName}: ${input.prompt}` },
    { role: 'model' as const, text: replyText },
  ].slice(-12);
  conversationMemory.set(memKey, nextHistory);

  return replyText;
}

export interface GeneratedAiImageResult {
  buffer: Buffer;
  mimeType: string;
  caption?: string;
}

export async function generateAiBotImage(input: {
  prompt: string;
  config?: BotAiConfig;
}): Promise<GeneratedAiImageResult> {
  const ai = getGeminiAiClient();
  const cfg = input.config || getDefaultBotAiConfig();
  const fullPrompt = cfg.imageStylePrompt?.trim()
    ? `${input.prompt.trim()}, ${cfg.imageStylePrompt.trim()}`
    : input.prompt.trim();

  let lastErr: unknown;
  let lastCaption = '';
  for (const model of IMAGE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: {
          parts: [{ text: fullPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: cfg.imageAspectRatio || '1:1',
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      let caption = '';
      for (const part of parts) {
        if ((part as { thought?: boolean }).thought) continue;
        if (part.text && !caption) {
          caption = part.text.trim();
        }
        if (part.inlineData?.data) {
          const mimeType = part.inlineData.mimeType || 'image/png';
          return {
            buffer: Buffer.from(part.inlineData.data, 'base64'),
            mimeType,
            caption: caption || undefined,
          };
        }
      }
      if (caption) lastCaption = caption;
    } catch (err) {
      lastErr = err;
      if (!isTransientAiError(err)) {
        throw new Error(formatAiError(err));
      }
    }
  }

  throw new Error(
    lastErr
      ? formatAiError(lastErr)
      : lastCaption ||
          'Image generation did not return an image payload. Verify GEMINI_API_KEY supports image generation.'
  );
}
