import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Database, KeyRound, Plus, Trash2 } from 'lucide-react';
import type { CloudDatabase, Locale, PublicUser } from '../types/cloud';
import { REGIONS } from '../data/catalog';
import { api } from '../lib/api';

interface DatabaseViewProps {
  locale: Locale;
  user: PublicUser | null;
  onRequireAuth: () => void;
}

export function DatabaseView({ locale, user, onRequireAuth }: DatabaseViewProps) {
  const [databases, setDatabases] = useState<CloudDatabase[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [engine, setEngine] = useState<'json-doc' | 'kv-store'>('json-doc');
  const [region, setRegion] = useState(user?.preferredRegion || 'bgw-1');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [recordKey, setRecordKey] = useState('');
  const [recordVal, setRecordVal] = useState('{"online": true, "plan": "aegis-cloud"}');
  const [filterQuery, setFilterQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDatabases = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.listDatabases();
      setDatabases(res.databases);
      if (res.databases.length > 0 && !selectedId) {
        setSelectedId(res.databases[0].id);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to load databases');
    } finally {
      setLoading(false);
    }
  }, [user, selectedId]);

  useEffect(() => {
    loadDatabases();
  }, [loadDatabases]);

  const activeDb = databases.find((d) => d.id === selectedId) || databases[0] || null;

  const handleCreateDb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setNotice(null);
    try {
      const res = await api.createDatabase(name.trim(), engine, region);
      setDatabases((prev) => [res.database, ...prev]);
      setSelectedId(res.database.id);
      setRevealedKey(res.plainApiKey);
      setName('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to create database');
    }
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDb || !recordKey.trim()) return;
    setNotice(null);
    let parsedValue: unknown = recordVal;
    try {
      parsedValue = JSON.parse(recordVal);
    } catch {
      parsedValue = recordVal;
    }
    try {
      const res = await api.upsertDatabaseRecord(activeDb.id, recordKey.trim(), parsedValue);
      setDatabases((prev) => prev.map((d) => (d.id === activeDb.id ? res.database : d)));
      setRecordKey('');
      setNotice(locale === 'ar' ? 'تم حفظ السجل في قاعدة البيانات.' : 'Record saved.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to save record');
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!activeDb) return;
    try {
      const res = await api.deleteDatabaseRecord(activeDb.id, recordId);
      setDatabases((prev) => prev.map((d) => (d.id === activeDb.id ? res.database : d)));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleDeleteDb = async (id: string) => {
    try {
      await api.deleteDatabase(id);
      setDatabases((prev) => prev.filter((d) => d.id !== id));
      if (selectedId === id) setSelectedId(null);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to delete database');
    }
  };

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const publicApiUrl = activeDb
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/api/db-public/${activeDb.id}/records`
    : '';

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {locale === 'ar' ? 'AEGIS Database — قواعد البيانات المدارة' : 'AEGIS Database — Managed Cloud Storage'}
        </h1>
        <p className="text-sm text-[var(--text-muted)] max-w-[68ch]">
          {locale === 'ar'
            ? 'أنشئ قواعد بيانات JSON و Key-Value لربطها مباشرة مع بوتاتك أو مواقعك عبر REST API ومفتاح وصول مشفر.'
            : 'Provision managed JSON Document and Key-Value stores with live REST API endpoints for your bots and hosted apps.'}
        </p>
      </div>

      {!user ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
          <Database className="w-8 h-8 mx-auto text-[var(--brand-accent)]" />
          <p className="text-sm text-[var(--text-muted)]">
            {locale === 'ar'
              ? 'سجّل الدخول إلى حساب AEGIS Account لإنشاء وإدارة قواعد بياناتك.'
              : 'Sign in to your AEGIS Account to provision and inspect managed databases.'}
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
          >
            {locale === 'ar' ? 'تسجيل الدخول الآن' : 'Sign In Now'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Create + Database List */}
          <div className="lg:col-span-4 space-y-5">
            <form
              onSubmit={handleCreateDb}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3.5"
            >
              <div className="text-sm font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? 'إنشاء قاعدة بيانات جديدة' : 'New Database Instance'}
              </div>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={locale === 'ar' ? 'مثال: bot-economy-db' : 'e.g. bot-economy-db'}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as 'json-doc' | 'kv-store')}
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="json-doc">JSON Document</option>
                  <option value="kv-store">Key-Value Store</option>
                </select>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  {REGIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{locale === 'ar' ? 'إنشاء قاعدة البيانات' : 'Create Database'}</span>
              </button>
            </form>

            {revealedKey && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>
                    {locale === 'ar'
                      ? 'مفتاح الـ API (يظهر مرة واحدة فقط — احفظه الآن):'
                      : 'Database API Key (shown once — save now):'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-[#0a131d] px-3 py-2 rounded-lg font-mono text-xs text-white" dir="ltr">
                  <span className="truncate">{revealedKey}</span>
                  <button
                    type="button"
                    onClick={() => copyText(revealedKey, 'new-key')}
                    className="shrink-0 text-[#7cc4fa] cursor-pointer"
                  >
                    {copiedId === 'new-key' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {loading && databases.length === 0 && (
                <div className="text-xs text-[var(--text-muted)]">Loading...</div>
              )}
              {databases.map((db) => (
                <div
                  key={db.id}
                  onClick={() => setSelectedId(db.id)}
                  className={`rounded-xl border p-4 cursor-pointer transition-colors space-y-1.5 ${
                    activeDb?.id === db.id
                      ? 'border-[var(--brand-accent)] bg-[var(--bg-surface)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)]">{db.name}</span>
                    <span className="text-[11px] font-mono text-[var(--brand-accent)]">
                      {db.records.length} rows
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                    {db.engine} · {db.region.toUpperCase()} · {db.apiKeyMasked}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Active DB Explorer + Live REST API */}
          <div className="lg:col-span-8 space-y-5">
            {notice && (
              <div className="p-3 rounded-lg border border-[var(--brand-accent)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]">
                {notice}
              </div>
            )}

            {activeDb ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">{activeDb.name}</h2>
                    <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                      ID: {activeDb.id} · Key: {activeDb.apiKeyMasked}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDb(activeDb.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'حذف القاعدة' : 'Delete DB'}</span>
                  </button>
                </div>

                {/* REST API Snippet */}
                <div className="rounded-lg bg-[#0a131d] border border-[var(--border-hairline)] p-4 space-y-2" dir="ltr">
                  <div className="flex items-center justify-between text-[11px] text-[#98abc0]">
                    <span>Live External REST Endpoint (x-db-key header)</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `curl -X POST "${publicApiUrl}" -H "Content-Type: application/json" -H "x-db-key: YOUR_DB_KEY" -d '{"key":"guild_1","value":{"welcome":true}}'`,
                          'curl'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[#7cc4fa] cursor-pointer"
                    >
                      {copiedId === 'curl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy curl</span>
                    </button>
                  </div>
                  <code className="block text-xs font-mono text-[#d6e2ef] break-all">
                    GET / POST {publicApiUrl}
                  </code>
                </div>

                {/* Insert / Upsert Record */}
                <form onSubmit={handleSaveRecord} className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="text-xs font-semibold text-[var(--text-muted)]">
                    {locale === 'ar' ? 'إضافة أو تحديث سجل (Key / JSON)' : 'Upsert Record (Key / JSON)'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <input
                      type="text"
                      required
                      value={recordKey}
                      onChange={(e) => setRecordKey(e.target.value)}
                      placeholder="user_151181"
                      className="sm:col-span-4 px-3.5 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                      dir="ltr"
                    />
                    <input
                      type="text"
                      required
                      value={recordVal}
                      onChange={(e) => setRecordVal(e.target.value)}
                      placeholder='{"coins": 500, "vip": true}'
                      className="sm:col-span-6 px-3.5 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                      dir="ltr"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
                    >
                      {locale === 'ar' ? 'حفظ' : 'Save'}
                    </button>
                  </div>
                </form>

                {/* Records Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {locale === 'ar' ? 'السجلات المخزنة' : 'Stored Records'}
                    </span>
                    <input
                      type="text"
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                      placeholder={locale === 'ar' ? 'بحث بالمفتاح...' : 'Filter by key...'}
                      className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    />
                  </div>

                  {activeDb.records.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--text-muted)] rounded-lg border border-dashed border-[var(--border-hairline)]">
                      {locale === 'ar' ? 'لا توجد سجلات بعد.' : 'No records stored yet.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-lg overflow-hidden">
                      {activeDb.records
                        .filter((r) => r.key.toLowerCase().includes(filterQuery.trim().toLowerCase()))
                        .map((rec) => (
                          <div
                            key={rec.id}
                            className="p-3.5 bg-[var(--bg-soft)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="text-xs font-mono font-bold text-[var(--brand-accent)]" dir="ltr">
                                {rec.key}
                              </div>
                              <pre className="text-xs font-mono text-[var(--text-primary)] overflow-x-auto" dir="ltr">
                                {typeof rec.value === 'string' ? rec.value : JSON.stringify(rec.value)}
                              </pre>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(rec.id)}
                              className="self-end sm:self-center text-xs text-red-400 hover:underline shrink-0 cursor-pointer"
                            >
                              {locale === 'ar' ? 'حذف' : 'Delete'}
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'أنشئ قاعدة بيانات من النموذج المجاور للبدء.'
                  : 'Create your first database instance using the form.'}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
