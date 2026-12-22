import { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Image as ImageIcon, MessageSquare, Send, Sparkles } from 'lucide-react';
import type { BotAiConfig, BotGuildMetaResponse, CloudBot, Locale } from '../types/cloud';
import { api } from '../lib/api';

interface AiBotStudioPanelProps {
  locale: Locale;
  bot: CloudBot;
  selectedGuildId: string;
  onBotUpdated: (updated: CloudBot) => void;
  onNotice: (msg: string) => void;
}

interface AiChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  imageDataUrl?: string;
}

const DEFAULT_AI_CFG: BotAiConfig = {
  enabledChannelIds: [],
  replyOnMention: true,
  replyOnReply: true,
  allowImageGen: true,
  replyLanguage: 'auto',
  personaPrompt:
    'You are an open, creative, intelligent AI companion in Discord answering naturally in Arabic and English.',
  imageStylePrompt: 'high quality, crisp lighting, detailed digital artwork',
  imageAspectRatio: '1:1',
};

export function AiBotStudioPanel({
  locale,
  bot,
  selectedGuildId,
  onBotUpdated,
  onNotice,
}: AiBotStudioPanelProps) {
  const [cfg, setCfg] = useState<BotAiConfig>(bot.aiConfig || DEFAULT_AI_CFG);
  const [meta, setMeta] = useState<BotGuildMetaResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const lastSyncedRef = useRef<string>(JSON.stringify(bot.aiConfig || DEFAULT_AI_CFG));

  // Live Web AI Chat + Image Console
  const [mode, setMode] = useState<'chat' | 'image'>('chat');
  const [promptInput, setPromptInput] = useState('');
  const [running, setRunning] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>(() =>
    (bot.aiHistory || []).map((h) => ({
      id: h.id,
      role: h.role,
      text: h.text,
      imageDataUrl: h.imageDataUrl,
    }))
  );

  useEffect(() => {
    const nextCfg = bot.aiConfig || DEFAULT_AI_CFG;
    lastSyncedRef.current = JSON.stringify(nextCfg);
    setCfg(nextCfg);
  }, [bot.id, bot.aiConfig]);

  useEffect(() => {
    setMessages(
      (bot.aiHistory || []).map((h) => ({
        id: h.id,
        role: h.role,
        text: h.text,
        imageDataUrl: h.imageDataUrl,
      }))
    );
  }, [bot.id]);

  useEffect(() => {
    const serialized = JSON.stringify(cfg);
    if (serialized === lastSyncedRef.current) return;
    setAutoSaveStatus('saving');
    const timer = window.setTimeout(() => {
      api
        .updateBotAiConfig(bot.id, cfg)
        .then((res) => {
          lastSyncedRef.current = JSON.stringify(res.bot.aiConfig || cfg);
          onBotUpdated(res.bot);
          setAutoSaveStatus('saved');
        })
        .catch(() => {
          setAutoSaveStatus('idle');
        });
    }, 750);
    return () => window.clearTimeout(timer);
  }, [cfg, bot.id]);

  const activeGuildId = selectedGuildId || bot.liveGuilds?.[0]?.guildId || '';
  useEffect(() => {
    if (bot.connectionMode === 'live' || activeGuildId) {
      api
        .getBotGuildMeta(bot.id, activeGuildId || undefined)
        .then((res) => setMeta(res.meta))
        .catch(() => undefined);
    }
  }, [bot.id, activeGuildId, bot.connectionMode]);

  const textChannels =
    meta?.textChannels ||
    bot.liveGuilds?.find((g) => g.guildId === activeGuildId)?.textChannels ||
    [];

  const toggleAiChannel = (chId: string) => {
    setCfg((prev) => {
      const exists = prev.enabledChannelIds.includes(chId);
      return {
        ...prev,
        enabledChannelIds: exists
          ? prev.enabledChannelIds.filter((c) => c !== chId)
          : [...prev.enabledChannelIds, chId],
      };
    });
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      const res = await api.updateBotAiConfig(bot.id, cfg);
      onBotUpdated(res.bot);
      onNotice(
        locale === 'ar'
          ? '✅ تم حفظ إعدادات الذكاء الاصطناعي المفتوح والقنوات والصور.'
          : '✅ Open AI configuration saved.'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to save AI config');
    } finally {
      setSaving(false);
    }
  };

  const handleSendAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = promptInput.trim();
    if (!prompt || running) return;
    setPromptInput('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: prompt }]);
    setRunning(true);
    try {
      const res = await api.testBotAi(bot.id, { mode, prompt });
      if (res.bot) onBotUpdated(res.bot);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'ai',
          text: res.reply,
          imageDataUrl: res.imageDataUrl,
        },
      ]);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'AI request failed';
      setMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: 'ai', text: `⚠️ ${errText}` },
      ]);
      onNotice(errText);
    } finally {
      setRunning(false);
    }
  };

  const handleClearMemory = async () => {
    try {
      await api.testBotAi(bot.id, { mode: 'clear' });
      setMessages([]);
      onNotice(locale === 'ar' ? '🧹 تم مسح ذاكرة المحادثة بنجاح.' : '🧹 Conversation memory cleared.');
    } catch {
      // ignore
    }
  };

  const p = bot.prefix || '!';

  return (
    <div className="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              {locale === 'ar'
                ? 'بوت الذكاء الاصطناعي المفتوح — ايجيس (دردشة + رد على المنشن + صناعة صور)'
                : 'ايجيس AI Bot (Auto Chat, Mention Replies & Image Generation)'}
            </h4>
            <p className="text-xs text-[var(--text-muted)]">
              {locale === 'ar'
                ? `يرد تلقائياً في القنوات المحددة أو عند منشنه في دسكورد، ويدعم ${p}ai و ${p}imagine و ${p}رسم`
                : `Auto-replies on @mention, reply, selected channels, ${p}ai, and ${p}imagine`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {autoSaveStatus !== 'idle' && (
            <span className="text-[11px] font-semibold text-emerald-400">
              {autoSaveStatus === 'saving'
                ? locale === 'ar'
                  ? 'جارٍ الحفظ التلقائي...'
                  : 'Auto-saving...'
                : locale === 'ar'
                  ? '✓ محفوظ تلقائياً'
                  : '✓ Auto-saved'}
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveConfig}
            disabled={saving}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
          >
            {saving ? '...' : locale === 'ar' ? 'حفظ إعدادات الـ AI' : 'Save AI Config'}
          </button>
        </div>
      </div>

      {/* Config Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCfg((c) => ({ ...c, replyOnMention: !c.replyOnMention }))}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                cfg.replyOnMention
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-muted)]'
              }`}
            >
              {cfg.replyOnMention ? '✓ ' : ''}
              {locale === 'ar' ? 'رد عند منشن البوت' : 'Reply on @Mention'}
            </button>
            <button
              type="button"
              onClick={() => setCfg((c) => ({ ...c, replyOnReply: !c.replyOnReply }))}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                cfg.replyOnReply
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-muted)]'
              }`}
            >
              {cfg.replyOnReply ? '✓ ' : ''}
              {locale === 'ar' ? 'رد عند عمل Reply' : 'Reply on Direct Reply'}
            </button>
            <button
              type="button"
              onClick={() => setCfg((c) => ({ ...c, allowImageGen: !c.allowImageGen }))}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                cfg.allowImageGen
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-muted)]'
              }`}
            >
              {cfg.allowImageGen ? '✓ ' : ''}
              {locale === 'ar' ? 'صناعة الصور (!imagine)' : 'Allow Image Gen'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar' ? 'لغة الرد' : 'Reply Language'}
              </label>
              <select
                value={cfg.replyLanguage}
                onChange={(e) =>
                  setCfg((c) => ({ ...c, replyLanguage: e.target.value as BotAiConfig['replyLanguage'] }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="auto">{locale === 'ar' ? 'تلقائي (حسب لغة المستخدم)' : 'Auto Match'}</option>
                <option value="ar">{locale === 'ar' ? 'العربية دائماً' : 'Arabic First'}</option>
                <option value="en">{locale === 'ar' ? 'الإنجليزية دائماً' : 'English First'}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar' ? 'أبعاد الصور' : 'Image Aspect Ratio'}
              </label>
              <select
                value={cfg.imageAspectRatio}
                onChange={(e) =>
                  setCfg((c) => ({
                    ...c,
                    imageAspectRatio: e.target.value as BotAiConfig['imageAspectRatio'],
                  }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="1:1">1:1 (Square)</option>
                <option value="16:9">16:9 (Landscape)</option>
                <option value="9:16">9:16 (Portrait)</option>
                <option value="4:3">4:3 (Classic)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)] block">
              {locale === 'ar'
                ? 'شخصية وتعليمات الذكاء الاصطناعي المفتوح (System Prompt)'
                : 'AI Persona & System Instructions'}
            </label>
            <textarea
              rows={3}
              value={cfg.personaPrompt}
              onChange={(e) => setCfg((c) => ({ ...c, personaPrompt: e.target.value }))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>

          {textChannels.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar'
                  ? 'قنوات الدردشة الحرة (يرد الـ AI على كل رسالة فيها تلقائياً بدون بادئة)'
                  : 'Open Auto-Reply Channels'}
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {textChannels.map((ch) => {
                  const active = cfg.enabledChannelIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleAiChannel(ch.id)}
                      className={`px-2.5 py-1 text-[11px] font-mono rounded-md border cursor-pointer ${
                        active
                          ? 'bg-[var(--brand-accent)]/20 border-[var(--brand-accent)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      #{ch.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Live AI Chat & Image Playground */}
        <div className="lg:col-span-6 flex flex-col rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-soft)]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode('chat')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'chat'
                    ? 'bg-[var(--brand-accent)] text-white'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'دردشة مفتوحة' : 'Open Chat'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('image')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'image'
                    ? 'bg-[var(--brand-accent)] text-white'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'صناعة صور' : 'Generate Image'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleClearMemory}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'مسح الذاكرة' : 'Reset'}</span>
            </button>
          </div>

          <div className="flex-1 min-h-[220px] max-h-[300px] overflow-y-auto p-3.5 space-y-3">
            {messages.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] text-center py-10">
                {mode === 'image'
                  ? locale === 'ar'
                    ? 'اكتب وصف الصورة المطلوبة وسيتم توليدها فوراً وإرسالها لـ Discord أيضاً.'
                    : 'Describe an image prompt to generate high-resolution artwork.'
                  : locale === 'ar'
                    ? 'تحدث مع البوت هنا بحرية أو جرب برمجياً وأي سؤال — نفس الذكاء يعمل داخل سيرفرك بدسكورد.'
                    : 'Chat directly with the Open AI bot.'}
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-lg text-xs space-y-2 ${
                    m.role === 'user'
                      ? 'bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/30 ms-8'
                      : 'bg-[var(--bg-soft)] border border-[var(--border-hairline)] me-8'
                  }`}
                >
                  <div className="whitespace-pre-wrap text-[var(--text-primary)] leading-relaxed">{m.text}</div>
                  {m.imageDataUrl && (
                    <div className="space-y-1.5">
                      <img
                        src={m.imageDataUrl}
                        alt=""
                        className="rounded-lg max-h-56 w-auto border border-[var(--border-hairline)]"
                      />
                      <a
                        href={m.imageDataUrl}
                        download="iraq-ai-image.png"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-accent)]"
                      >
                        <Download className="w-3 h-3" />
                        <span>{locale === 'ar' ? 'تحميل الصورة' : 'Download PNG'}</span>
                      </a>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendAi} className="p-2.5 border-t border-[var(--border-hairline)] flex gap-2">
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={
                mode === 'image'
                  ? locale === 'ar'
                    ? 'صف الصورة التي تريد صناعتها (مثال: قلعة في السماء ليلاً)...'
                    : 'Describe image prompt...'
                  : locale === 'ar'
                    ? 'اسأل الذكاء الاصطناعي أي شيء...'
                    : 'Ask AI anything...'
              }
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={running}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{running ? '...' : locale === 'ar' ? 'إرسال' : 'Send'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
