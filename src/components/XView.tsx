import { useCallback, useEffect, useState } from 'react';
import { Check, Code2, Copy, ExternalLink, Link2, Trash2 } from 'lucide-react';
import type { Locale, PublicUser, ShortLinkOrPaste } from '../types/cloud';
import { api } from '../lib/api';

interface XViewProps {
  locale: Locale;
  user: PublicUser | null;
  onRequireAuth: () => void;
}

export function XView({ locale, user, onRequireAuth }: XViewProps) {
  const [items, setItems] = useState<ShortLinkOrPaste[]>([]);
  const [kind, setKind] = useState<'link' | 'paste'>('link');
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [content, setContent] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listXItems();
      setItems(res.items);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to load links');
    }
  }, [user]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setNotice(null);
    try {
      const res = await api.createXItem({
        kind,
        slug: slug.trim() || undefined,
        title: title.trim() || undefined,
        targetUrl: kind === 'link' ? targetUrl.trim() : undefined,
        content: kind === 'paste' ? content : undefined,
        language: kind === 'paste' ? language : undefined,
      });
      setItems((prev) => [res.item, ...prev]);
      setSlug('');
      setTitle('');
      setTargetUrl('');
      setContent('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Creation failed');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteXItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const getPublicUrl = (item: ShortLinkOrPaste) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}${item.kind === 'link' ? '/x/' : '/p/'}${item.slug}`;
  };

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {locale === 'ar' ? 'AEGIS X — اختصار الروابط ومشاركة الأكواد' : 'AEGIS X — Short Links & Code Pastes'}
        </h1>
        <p className="text-sm text-[var(--text-muted)] max-w-[65ch]">
          {locale === 'ar'
            ? 'أنشئ روابط مختصرة فورية (/x/slug) أو صفحات مشاركة أكواد وملفات (/p/slug) مع إحصائيات زيارات حقيقية.'
            : 'Create live custom short URLs (/x/slug) or syntax-clean developer pastes (/p/slug) with live visit tracking.'}
        </p>
      </div>

      {!user ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
          <Link2 className="w-8 h-8 mx-auto text-[var(--brand-accent)]" />
          <p className="text-sm text-[var(--text-muted)]">
            {locale === 'ar'
              ? 'سجّل الدخول لإدارة روابطك المختصرة ومشاركات الأكواد.'
              : 'Sign in to create and track your AEGIS X short links and pastes.'}
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
          >
            {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreate}
            className="lg:col-span-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <div className="flex gap-1 p-1 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setKind('link')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                  kind === 'link'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {locale === 'ar' ? 'اختصار رابط (/x/)' : 'Short Link (/x/)'}
              </button>
              <button
                type="button"
                onClick={() => setKind('paste')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                  kind === 'paste'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {locale === 'ar' ? 'مشاركة كود (/p/)' : 'Code Paste (/p/)'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'الرابط المختصر (اختياري)' : 'Custom Slug (optional)'}
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="my-bot"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'العنوان' : 'Title'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={locale === 'ar' ? 'رابط المشروع' : 'Project Link'}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            {kind === 'link' ? (
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'الرابط الأصلي (https://...)' : 'Destination URL (https://...)'}
                </label>
                <input
                  type="url"
                  required
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://discord.gg/..."
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)]">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    <option value="javascript">JavaScript / Node.js</option>
                    <option value="typescript">TypeScript</option>
                    <option value="python">Python</option>
                    <option value="json">JSON</option>
                    <option value="html">HTML / CSS</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'الكود أو النص' : 'Paste Content'}
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="console.log('ايجيس');"
                    className="w-full p-3 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                </div>
              </>
            )}

            {notice && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {notice}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
            >
              {kind === 'link'
                ? locale === 'ar'
                  ? 'إنشاء الرابط المختصر'
                  : 'Create Short Link'
                : locale === 'ar'
                  ? 'نشر صفحة الكود'
                  : 'Publish Code Paste'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {items.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'لا توجد روابط أو مشاركات أكواد بعد.'
                  : 'No short links or pastes created yet.'}
              </div>
            ) : (
              items.map((item) => {
                const publicUrl = getPublicUrl(item);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs text-[var(--brand-accent)] font-mono">
                          {item.kind === 'link' ? (
                            <Link2 className="w-3.5 h-3.5" />
                          ) : (
                            <Code2 className="w-3.5 h-3.5" />
                          )}
                          <span>{item.kind.toUpperCase()}</span>
                          <span>·</span>
                          <span>{item.clicks} views</span>
                        </div>
                        <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs font-mono text-[var(--text-muted)] truncate" dir="ltr">
                          {publicUrl}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(publicUrl);
                            setCopiedId(item.id);
                            setTimeout(() => setCopiedId(null), 1800);
                          }}
                          className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <a
                          href={publicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
