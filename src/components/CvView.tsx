import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, FileText, Plus, Printer, Trash2 } from 'lucide-react';
import type { DeveloperCVProject, Locale, PublicUser } from '../types/cloud';
import { api } from '../lib/api';

interface CvViewProps {
  locale: Locale;
  user: PublicUser | null;
  onRequireAuth: () => void;
}

export function CvView({ locale, user, onRequireAuth }: CvViewProps) {
  const [slug, setSlug] = useState('');
  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('Baghdad, Iraq');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('TypeScript, Node.js, Discord.js, Linux');
  const [emailPublic, setEmailPublic] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [discordTag, setDiscordTag] = useState('');
  const [projects, setProjects] = useState<DeveloperCVProject[]>([]);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCv = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.getCv();
      const cv = res.cv;
      setSlug(cv.slug);
      setFullName(cv.fullName);
      setHeadline(cv.headline);
      setLocation(cv.location);
      setBio(cv.bio);
      setSkillsText(cv.skills.join(', '));
      setEmailPublic(cv.emailPublic);
      setGithubUrl(cv.githubUrl);
      setDiscordTag(cv.discordTag);
      setProjects(cv.projects || []);
    } catch {
      // keep defaults
    }
  }, [user]);

  useEffect(() => {
    loadCv();
  }, [loadCv]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.saveCv({
        slug: slug.trim(),
        fullName: fullName.trim(),
        headline: headline.trim(),
        location: location.trim(),
        bio: bio.trim(),
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        emailPublic: emailPublic.trim(),
        githubUrl: githubUrl.trim(),
        discordTag: discordTag.trim(),
        projects: projects.filter((p) => p.name.trim()),
      });
      setSlug(res.cv.slug);
      setNotice(locale === 'ar' ? 'تم حفظ ونشر سيرتك الذاتية بنجاح.' : 'Developer CV saved and published live.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const publicCvUrl = slug
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/cv/${slug}`
    : '';

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {locale === 'ar' ? 'AEGIS CV — منشئ السيرة الذاتية للمطورين' : 'AEGIS CV — Developer Portfolio Builder'}
        </h1>
        <p className="text-sm text-[var(--text-muted)] max-w-[65ch]">
          {locale === 'ar'
            ? 'صمّم ملفك المهني وسيرتك الذاتية البرمجية مع رابط عام مباشر (/cv/your-name) وإمكانية الطباعة PDF.'
            : 'Build your cloud developer portfolio with a live shareable page (/cv/your-name) and print-ready layout.'}
        </p>
      </div>

      {!user ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
          <FileText className="w-8 h-8 mx-auto text-[var(--brand-accent)]" />
          <p className="text-sm text-[var(--text-muted)]">
            {locale === 'ar'
              ? 'سجّل الدخول لإنشاء وتحديث صفحة AEGIS CV الخاصة بك.'
              : 'Sign in to customize and publish your AEGIS CV profile.'}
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
            onSubmit={handleSave}
            className="lg:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'الرابط المختصر (/cv/...)' : 'Public Slug (/cv/...)'}
                </label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'المسمى الوظيفي' : 'Headline / Role'}
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'الموقع الجغرافي' : 'Location'}
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[var(--text-muted)]">
                {locale === 'ar' ? 'نبذة تعريفية' : 'Biography'}
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-3 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[var(--text-muted)]">
                {locale === 'ar' ? 'المهارات (مفصولة بفاصلة)' : 'Skills (comma separated)'}
              </label>
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="email"
                value={emailPublic}
                onChange={(e) => setEmailPublic(e.target.value)}
                placeholder="Public Email"
                className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <input
                type="text"
                value={discordTag}
                onChange={(e) => setDiscordTag(e.target.value)}
                placeholder="Discord ID / Tag"
                className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>

            <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  {locale === 'ar' ? 'المشاريع والأعمال' : 'Featured Projects'}
                </span>
                <button
                  type="button"
                  onClick={() => setProjects((p) => [...p, { name: '', url: '', summary: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-accent)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'إضافة مشروع' : 'Add Project'}</span>
                </button>
              </div>
              {projects.map((proj, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={proj.name}
                      onChange={(e) =>
                        setProjects((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                        )
                      }
                      placeholder="Project Name"
                      className="flex-1 px-2.5 py-1.5 text-xs rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    />
                    <input
                      type="url"
                      value={proj.url}
                      onChange={(e) =>
                        setProjects((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item))
                        )
                      }
                      placeholder="https://..."
                      className="flex-1 px-2.5 py-1.5 text-xs rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setProjects((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={proj.summary}
                    onChange={(e) =>
                      setProjects((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, summary: e.target.value } : item))
                      )
                    }
                    placeholder={locale === 'ar' ? 'وصف مختصر للمشروع' : 'Short project summary'}
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  />
                </div>
              ))}
            </div>

            {notice && (
              <div className="p-3 rounded-lg border border-[var(--brand-accent)] bg-[var(--bg-soft)] text-xs text-[var(--text-primary)]">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
            >
              {saving ? '...' : locale === 'ar' ? 'حفظ ونشر السيرة الذاتية' : 'Save & Publish CV'}
            </button>
          </form>

          {/* Right: Live Preview + Public Link */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                {locale === 'ar' ? 'الرابط العام المباشر' : 'Live Public URL'}
              </div>
              {publicCvUrl && (
                <div className="flex items-center gap-2">
                  <div className="flex-1 px-3 py-2 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-primary)] truncate" dir="ltr">
                    {publicCvUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(publicCvUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <a
                    href={publicCvUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg bg-[var(--brand-accent)] text-white"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'طباعة / حفظ كـ PDF' : 'Print / Export PDF'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="border-b border-[var(--border-hairline)] pb-3">
                <h2 className="text-xl font-bold text-[var(--text-primary)]">{fullName || 'Developer Name'}</h2>
                <div className="text-xs text-[var(--brand-accent)] font-medium mt-0.5">
                  {headline} · {location}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">{bio}</p>
              <div className="flex flex-wrap gap-1.5">
                {skillsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--text-primary)]"
                    >
                      {skill}
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
