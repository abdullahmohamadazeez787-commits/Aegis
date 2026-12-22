import { useCallback, useEffect, useState } from 'react';
import { Check, Code2, Copy, Download, Gamepad2, History, Sparkles, Trash2 } from 'lucide-react';
import type { CodeGenerationRecord, Locale, PublicUser } from '../../types/cloud';
import { api } from '../../lib/api';

interface AiCodeStudiosTabProps {
  studio: 'codegen' | 'roblox';
  locale: Locale;
  user: PublicUser | null;
  lastAiRecordId?: string;
  onRecordSelected?: (recordId: string) => void;
  onRequireAuth: () => void;
}

const CODE_LANGUAGES = [
  'TypeScript',
  'JavaScript (Node.js)',
  'Python',
  'HTML / CSS / React',
  'SQL (PostgreSQL)',
  'C#',
  'C++',
  'Go',
  'PHP',
  'Lua',
];

const ROBLOX_GENRES = [
  { id: 'Obby', ar: 'أوبي (Obby Stages)', en: 'Obby Platformer' },
  { id: 'Simulator', ar: 'محاكي (Simulator & Pets)', en: 'Simulator & Currency' },
  { id: 'Tycoon', ar: 'تايكون (Tycoon Builder)', en: 'Tycoon Empire' },
  { id: 'PVP Arena', ar: 'ساحة قتال (PVP Combat)', en: 'PVP Combat Arena' },
  { id: 'Roleplay City', ar: 'مدينة حياة واقعية', en: 'Roleplay City Map' },
  { id: 'Shop & Admin GUI', ar: 'متجر + أوامر أدمن', en: 'Shop & Admin Commands' },
];

export function AiCodeStudiosTab({
  studio,
  locale,
  user,
  lastAiRecordId,
  onRecordSelected,
  onRequireAuth,
}: AiCodeStudiosTabProps) {
  // General code studio state
  const [mode, setMode] = useState<'build' | 'debug' | 'refactor' | 'explain'>('build');
  const [language, setLanguage] = useState('TypeScript');
  const [existingCode, setExistingCode] = useState('');

  // Roblox studio state
  const [genre, setGenre] = useState('Obby');
  const [includeMapBuilder, setIncludeMapBuilder] = useState(true);
  const [includeDataStore, setIncludeDataStore] = useState(true);
  const [includeUi, setIncludeUi] = useState(true);

  // Shared generation & output state
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState<CodeGenerationRecord[]>([]);
  const [activeRecord, setActiveRecord] = useState<CodeGenerationRecord | null>(null);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedFile, setCopiedFile] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      setActiveRecord(null);
      return;
    }
    try {
      const res = await api.listAiHistory();
      const targetStudio = studio === 'codegen' ? 'general' : 'roblox';
      const filtered = res.items.filter((i) => i.studio === targetStudio);
      setHistory(filtered);
      if (filtered.length > 0) {
        const preferred =
          (lastAiRecordId && filtered.find((i) => i.id === lastAiRecordId)) || filtered[0];
        setActiveRecord(preferred);
        setActiveFileIndex(0);
      } else {
        setActiveRecord(null);
      }
    } catch {
      // ignore
    }
  }, [user?.id, studio, lastAiRecordId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (prompt.trim().length < 4) {
      setError(locale === 'ar' ? 'اكتب وصفاً واضحاً (4 أحرف على الأقل).' : 'Enter a clear prompt (4+ chars).');
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res =
        studio === 'codegen'
          ? await api.generateCode({
              prompt: prompt.trim(),
              language,
              mode,
              existingCode: existingCode.trim() || undefined,
            })
          : await api.generateRoblox({
              prompt: prompt.trim(),
              genre,
              includeDataStore,
              includeUi,
              includeMapBuilder,
            });
      setActiveRecord(res.record);
      setActiveFileIndex(0);
      setHistory((prev) => [res.record, ...prev.filter((x) => x.id !== res.record.id)]);
      onRecordSelected?.(res.record.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      await api.deleteAiHistory(id);
      const remaining = history.filter((h) => h.id !== id);
      setHistory(remaining);
      if (activeRecord?.id === id) {
        setActiveRecord(remaining[0] || null);
        setActiveFileIndex(0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item');
    }
  };

  const activeFile = activeRecord?.files?.[activeFileIndex] || activeRecord?.files?.[0] || null;

  const handleCopyCode = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.code);
    setCopiedFile(true);
    window.setTimeout(() => setCopiedFile(false), 1800);
  };

  const handleDownloadFile = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name || (studio === 'roblox' ? 'Script.lua' : 'code.txt');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-4">
            {studio === 'roblox' ? (
              <Gamepad2 className="w-4 h-4 text-[var(--brand-accent)]" />
            ) : (
              <Code2 className="w-4 h-4 text-[var(--brand-accent)]" />
            )}
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {studio === 'roblox'
                ? locale === 'ar'
                  ? 'صانع مابات وكودات روبلوكس (Roblox Studio Luau)'
                  : 'AI Roblox Map & Luau Script Generator'
                : locale === 'ar'
                  ? 'صانع الكودات البرمجية بالذكاء الاصطناعي'
                  : 'AI Programming Code Generator'}
            </h2>
          </div>

          {!user && (
            <div className="p-3.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text-muted)]">
                {locale === 'ar' ? 'سجّل الدخول لحفظ مشاريعك وأكوادك.' : 'Sign in to save generated projects.'}
              </span>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-3 py-1.5 font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
              >
                {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          )}

          {studio === 'codegen' ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'build', ar: 'بناء كود', en: 'Build' },
                    { id: 'debug', ar: 'إصلاح أخطاء', en: 'Debug' },
                    { id: 'refactor', ar: 'تحسين', en: 'Refactor' },
                    { id: 'explain', ar: 'شرح', en: 'Explain' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`py-2 px-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                      mode === m.id
                        ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)] font-semibold'
                        : 'bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {locale === 'ar' ? m.ar : m.en}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {locale === 'ar' ? 'لغة البرمجة' : 'Language / Stack'}
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  {CODE_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {locale === 'ar' ? 'نوع الماب / النظام' : 'Roblox Genre'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {ROBLOX_GENRES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGenre(g.id)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border text-start cursor-pointer truncate ${
                        genre === g.id
                          ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)] font-semibold'
                          : 'bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {locale === 'ar' ? g.ar : g.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-2 text-xs text-[var(--text-primary)]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeMapBuilder}
                    onChange={(e) => setIncludeMapBuilder(e.target.checked)}
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>
                    {locale === 'ar'
                      ? 'كود بناء الماب 3D تلقائياً (Workspace MapBuilder)'
                      : 'Include 3D Map Builder Script (Workspace)'}
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDataStore}
                    onChange={(e) => setIncludeDataStore(e.target.checked)}
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>
                    {locale === 'ar'
                      ? 'نظام حفظ النقاط والبيانات (DataStoreService)'
                      : 'Include DataStoreService Saving'}
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeUi}
                    onChange={(e) => setIncludeUi(e.target.checked)}
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>
                    {locale === 'ar'
                      ? 'واجهات ScreenGui و LocalScript للمتجر والعدادات'
                      : 'Include StarterGui & HUD LocalScripts'}
                  </span>
                </label>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {studio === 'roblox'
                ? locale === 'ar'
                  ? 'صف ماب روبلوكس أو السكربت المطلوب'
                  : 'Describe your Roblox map & gameplay mechanics'
                : locale === 'ar'
                  ? 'صف المشروع أو الكود المطلوب'
                  : 'Describe what you want to build or fix'}
            </label>
            <textarea
              rows={4}
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                studio === 'roblox'
                  ? locale === 'ar'
                    ? 'مثلاً: اصنع ماب أوبي من 12 مرحلة مع ليزر متحرك، نقاط حفظ Checkpoints، ونظام نقود يشتري ألوان سرعة.'
                    : 'e.g. Build a 12-stage neon Obby with moving lasers, checkpoints, leaderstats, and a speed coil shop.'
                  : locale === 'ar'
                    ? 'مثلاً: اصنع API بلغة Node.js مع مصادقة JWT ونظام نقاط ومستويات...'
                    : 'e.g. Create an Express REST API with rate limiting and SQLite...'
              }
              className="w-full p-3 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            />
          </div>

          {studio === 'roblox' && (
            <div className="flex flex-wrap gap-1.5">
              {(locale === 'ar'
                ? [
                    'ماب أوبي 15 مرحلة + Checkpoints',
                    'متجر حيوانات أليفة + عملات DataStore',
                    'أوامر أدمن VIP (:fly :speed :kick)',
                  ]
                : [
                    '15-Stage Neon Obby + Checkpoints',
                    'Pet Simulator + Coins DataStore',
                    'Admin Commands System (:fly :speed)',
                  ]
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPrompt(preset)}
                  className="px-2.5 py-1 text-[11px] rounded-md bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          )}

          {studio === 'codegen' && mode !== 'build' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                {locale === 'ar' ? 'الصق الكود الحالي (اختياري)' : 'Paste existing code (optional)'}
              </label>
              <textarea
                rows={4}
                value={existingCode}
                onChange={(e) => setExistingCode(e.target.value)}
                placeholder="// Paste code here..."
                className="w-full p-3 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[#0a131d] text-[#d6e2ef]"
                dir="ltr"
              />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {generating
                ? locale === 'ar'
                  ? 'جارٍ التوليد والبرمجة...'
                  : 'Generating code...'
                : studio === 'roblox'
                  ? locale === 'ar'
                    ? 'إنشاء الماب والسكربتات الآن'
                    : 'Generate Roblox Map & Scripts'
                  : locale === 'ar'
                    ? 'توليد الكود الآن'
                    : 'Generate Code'}
            </span>
          </button>
        </form>

        {/* Output + Persistent History */}
        <div className="lg:col-span-7 space-y-5">
          {activeRecord ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="space-y-1 border-b border-[var(--border-hairline)] pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{activeRecord.title}</h3>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-[var(--brand-accent)]">
                    {activeRecord.language}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{activeRecord.summary}</p>
              </div>

              {/* File Tabs */}
              {activeRecord.files.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activeRecord.files.map((f, idx) => (
                    <button
                      key={`${f.name}_${idx}`}
                      type="button"
                      onClick={() => setActiveFileIndex(idx)}
                      className={`px-3 py-1.5 text-xs font-mono rounded-lg border cursor-pointer whitespace-nowrap ${
                        activeFileIndex === idx
                          ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)] font-semibold'
                          : 'bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                      }`}
                      dir="ltr"
                    >
                      {f.name}
                    </button>
                  ))}
                </div>
              )}

              {activeFile && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]" dir="ltr">
                      {activeFile.scriptType && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                          {activeFile.scriptType}
                        </span>
                      )}
                      {activeFile.robloxPath && (
                        <span className="text-[var(--text-muted)]">→ {activeFile.robloxPath}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                      >
                        {copiedFile ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedFile ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : locale === 'ar' ? 'نسخ' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadFile}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{locale === 'ar' ? 'تحميل' : 'Download'}</span>
                      </button>
                    </div>
                  </div>

                  <pre
                    className="p-4 rounded-xl bg-[#0a131d] border border-[var(--border-hairline)] text-xs font-mono text-[#d6e2ef] overflow-auto max-h-[420px] leading-relaxed"
                    dir="ltr"
                  >
                    {activeFile.code}
                  </pre>
                </div>
              )}

              {activeRecord.setupSteps.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {studio === 'roblox'
                      ? locale === 'ar'
                        ? 'خطوات التركيب داخل Roblox Studio:'
                        : 'Roblox Studio Setup Steps:'
                      : locale === 'ar'
                        ? 'خطوات التشغيل:'
                        : 'Setup Steps:'}
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-[var(--text-muted)]">
                    {activeRecord.setupSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
              {studio === 'roblox'
                ? locale === 'ar'
                  ? 'اكتب فكرة ماب روبلوكس واضغط "إنشاء الماب والسكربتات الآن" لتحصل على كودات Luau كاملة جاهزة للنسخ والتركيب.'
                  : 'Enter your Roblox map prompt to generate complete Luau scripts and Workspace map builders.'
                : locale === 'ar'
                  ? 'اكتب وصف الكود أو الصق كوداً لإصلاحه، وستُحفظ جميع أعمالك تلقائياً هنا للعودة إليها لاحقاً.'
                  : 'Describe what you want to build or debug — all generated projects persist in your account.'}
            </div>
          )}

          {/* Persistent History List */}
          {history.length > 0 && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <History className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {locale === 'ar'
                    ? `سجل المشاريع المحفوظة (${history.length})`
                    : `Saved Project History (${history.length})`}
                </span>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-3 text-xs transition-colors ${
                      activeRecord?.id === item.id
                        ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/10'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-soft)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRecord(item);
                        setActiveFileIndex(0);
                        onRecordSelected?.(item.id);
                      }}
                      className="min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <div className="font-bold text-[var(--text-primary)] truncate">{item.title}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                        {item.language} · {item.files.length} files
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(item.id)}
                      className="p-1.5 text-red-400 hover:bg-red-500/10 rounded cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
