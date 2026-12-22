import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Edit3,
  ExternalLink,
  FileCode2,
  Folder,
  FolderPlus,
  Play,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Square,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CloudService, Locale, SiteFileEntry } from '../types/cloud';
import { api } from '../lib/api';

interface HostingPanelProps {
  locale: Locale;
  service: CloudService;
  onServiceUpdated: (updated: CloudService) => void;
  onServiceDeleted: (serviceId: string) => void;
  onNotice: (msg: string) => void;
}

type HostingSubTab = 'console' | 'files' | 'settings';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function HostingPanel({
  locale,
  service,
  onServiceUpdated,
  onServiceDeleted,
  onNotice,
}: HostingPanelProps) {
  const isAr = locale === 'ar';
  const [subTab, setSubTab] = useState<HostingSubTab>('files');

  // Console state
  const [terminalCmd, setTerminalCmd] = useState('');

  // File manager state
  const [currentDir, setCurrentDir] = useState('');
  const [files, setFiles] = useState<SiteFileEntry[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [activeFilePath, setActiveFilePath] = useState('index.html');
  const [activeFileContent, setActiveFileContent] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [savingFile, setSavingFile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Settings / Startup state
  const [srvName, setSrvName] = useState(service.name);
  const [startupCommand, setStartupCommand] = useState(
    service.startupCommand || `node ${service.mainFile || 'app.js'}`
  );
  const [mainFile, setMainFile] = useState(service.mainFile || 'app.js');
  const [runtime, setRuntime] = useState<'nodejs-22' | 'nodejs-20' | 'static-web'>(
    service.runtime || 'nodejs-22'
  );
  const [autoRestart, setAutoRestart] = useState(service.autoRestart !== false);
  const [envRows, setEnvRows] = useState<Array<{ key: string; value: string }>>(() =>
    Object.entries(service.envVars || {}).map(([key, value]) => ({ key, value }))
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [autoSaveFileState, setAutoSaveFileState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [autoSaveSettingsState, setAutoSaveSettingsState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const lastLoadedContentRef = useRef<{ path: string; content: string }>({ path: '', content: '' });
  const lastSyncedSettingsRef = useRef<string>('');

  const buildSettingsSnapshot = (
    name: string,
    cmd: string,
    entry: string,
    rt: string,
    restart: boolean,
    rows: Array<{ key: string; value: string }>
  ) => JSON.stringify({ name, cmd, entry, rt, restart, rows });

  useEffect(() => {
    const nextRows = Object.entries(service.envVars || {}).map(([key, value]) => ({ key, value }));
    const nextCmd = service.startupCommand || `node ${service.mainFile || 'app.js'}`;
    const nextEntry = service.mainFile || 'app.js';
    const nextRt = service.runtime || 'nodejs-22';
    const nextRestart = service.autoRestart !== false;
    lastSyncedSettingsRef.current = buildSettingsSnapshot(
      service.name,
      nextCmd,
      nextEntry,
      nextRt,
      nextRestart,
      nextRows
    );
    setSrvName(service.name);
    setStartupCommand(nextCmd);
    setMainFile(nextEntry);
    setRuntime(nextRt);
    setAutoRestart(nextRestart);
    setEnvRows(nextRows);
  }, [service.id]);

  const loadFiles = useCallback(
    async (dir = currentDir, preferredFile?: string) => {
      setLoadingFiles(true);
      try {
        const res = await api.listServiceFiles(service.id, dir);
        setFiles(res.files);
        const firstFile = res.files.find((f) => f.type === 'file');
        const target =
          preferredFile && res.files.some((f) => f.path === preferredFile && f.type === 'file')
            ? preferredFile
            : firstFile?.path || '';
        if (target) {
          setActiveFilePath(target);
          try {
            const fileRes = await api.readServiceFile(service.id, target);
            lastLoadedContentRef.current = { path: target, content: fileRes.content };
            setActiveFileContent(fileRes.content);
          } catch {
            lastLoadedContentRef.current = { path: target, content: '' };
            setActiveFileContent('');
          }
        }
      } catch {
        setFiles([]);
      } finally {
        setLoadingFiles(false);
      }
    },
    [service.id, currentDir]
  );

  useEffect(() => {
    setCurrentDir('');
    void loadFiles('', 'index.html');
  }, [service.id]);

  const handlePower = async (action: 'start' | 'stop' | 'restart' | 'renew') => {
    try {
      const res = await api.powerService(service.id, action);
      onServiceUpdated(res.service);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleDelete = async () => {
    try {
      await api.deleteService(service.id);
      onServiceDeleted(service.id);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleRunTerminal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalCmd.trim()) return;
    try {
      const res = await api.runServiceCommand(service.id, terminalCmd.trim());
      onServiceUpdated(res.service);
      setTerminalCmd('');
      void loadFiles(currentDir, activeFilePath);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Command failed');
    }
  };

  const handleOpenEntry = async (entry: SiteFileEntry) => {
    if (entry.type === 'dir') {
      setCurrentDir(entry.path);
      await loadFiles(entry.path);
      return;
    }
    try {
      setActiveFilePath(entry.path);
      const res = await api.readServiceFile(service.id, entry.path);
      lastLoadedContentRef.current = { path: entry.path, content: res.content };
      setActiveFileContent(res.content);
      setAutoSaveFileState('idle');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Unable to read file');
    }
  };

  const handleGoUpDir = async () => {
    if (!currentDir) return;
    const parts = currentDir.split('/');
    parts.pop();
    const parent = parts.join('/');
    setCurrentDir(parent);
    await loadFiles(parent);
  };

  const handleSaveFile = async () => {
    const cleanNew = newFileName.trim();
    const targetPath = cleanNew
      ? currentDir
        ? `${currentDir}/${cleanNew}`
        : cleanNew
      : activeFilePath;
    if (!targetPath) return;

    setSavingFile(true);
    try {
      const res = await api.saveServiceFile(service.id, targetPath, activeFileContent, currentDir);
      lastLoadedContentRef.current = { path: targetPath, content: activeFileContent };
      setFiles(res.files);
      setActiveFilePath(targetPath);
      setNewFileName('');
      setAutoSaveFileState('saved');
      onNotice(isAr ? `تم حفظ الملف ${targetPath}` : `Saved ${targetPath}`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to save file');
    } finally {
      setSavingFile(false);
    }
  };

  useEffect(() => {
    if (!activeFilePath || newFileName.trim()) return;
    if (
      lastLoadedContentRef.current.path === activeFilePath &&
      lastLoadedContentRef.current.content === activeFileContent
    ) {
      return;
    }
    setAutoSaveFileState('saving');
    const pathToSave = activeFilePath;
    const contentToSave = activeFileContent;
    const dirToSave = currentDir;
    const timer = window.setTimeout(() => {
      api
        .saveServiceFile(service.id, pathToSave, contentToSave, dirToSave)
        .then((res) => {
          lastLoadedContentRef.current = { path: pathToSave, content: contentToSave };
          setFiles(res.files);
          setAutoSaveFileState('saved');
        })
        .catch(() => setAutoSaveFileState('idle'));
    }, 850);
    return () => window.clearTimeout(timer);
  }, [activeFileContent, activeFilePath, newFileName, currentDir, service.id]);

  useEffect(() => {
    const snap = buildSettingsSnapshot(
      srvName,
      startupCommand,
      mainFile,
      runtime,
      autoRestart,
      envRows
    );
    if (!lastSyncedSettingsRef.current || snap === lastSyncedSettingsRef.current) return;
    if (srvName.trim().length < 2) return;
    setAutoSaveSettingsState('saving');
    const timer = window.setTimeout(() => {
      const envVars: Record<string, string> = {};
      for (const row of envRows) {
        const k = row.key.trim();
        if (k && /^[A-Za-z0-9_.-]{1,50}$/.test(k)) envVars[k] = row.value;
      }
      api
        .updateServiceSettings(service.id, {
          name: srvName.trim(),
          startupCommand: startupCommand.trim(),
          mainFile: mainFile.trim(),
          runtime,
          autoRestart,
          envVars,
        })
        .then((res) => {
          lastSyncedSettingsRef.current = snap;
          onServiceUpdated(res.service);
          setAutoSaveSettingsState('saved');
        })
        .catch(() => setAutoSaveSettingsState('idle'));
    }, 850);
    return () => window.clearTimeout(timer);
  }, [srvName, startupCommand, mainFile, runtime, autoRestart, envRows, service.id]);

  const handleCreateFolder = async () => {
    const clean = newFolderName.trim();
    if (!clean) return;
    try {
      const res = await api.createServiceFolder(service.id, clean, currentDir);
      setFiles(res.files);
      setNewFolderName('');
      onNotice(isAr ? `تم إنشاء المجلد ${clean}` : `Created folder ${clean}`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Folder creation failed');
    }
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const selected = Array.from(fileList).slice(0, 20);
      const uploads = await Promise.all(
        selected.map(async (file) => {
          const buf = await file.arrayBuffer();
          return {
            path: file.name,
            contentBase64: arrayBufferToBase64(buf),
          };
        })
      );
      const res = await api.uploadServiceFiles(service.id, uploads, currentDir);
      setFiles(res.files);
      onNotice(
        isAr
          ? `تم رفع ${res.uploadedCount} ملف(ات) بنجاح`
          : `Uploaded ${res.uploadedCount} file(s)`
      );
      const firstUploaded = selected[0]?.name;
      if (firstUploaded) {
        const uploadedPath = currentDir ? `${currentDir}/${firstUploaded}` : firstUploaded;
        try {
          const readRes = await api.readServiceFile(service.id, uploadedPath);
          setActiveFilePath(uploadedPath);
          setActiveFileContent(readRes.content);
        } catch {
          // non-text upload
        }
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadFile = async (entry: SiteFileEntry) => {
    try {
      const res = await api.readServiceFile(service.id, entry.path);
      const blob = new Blob([res.content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = entry.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Download failed');
    }
  };

  const handleConfirmRename = async (oldPath: string) => {
    const clean = renameDraft.trim();
    if (!clean) {
      setRenamingPath(null);
      return;
    }
    const targetPath = currentDir && !clean.includes('/') ? `${currentDir}/${clean}` : clean;
    try {
      const res = await api.renameServicePath(service.id, oldPath, targetPath, currentDir);
      setFiles(res.files);
      if (activeFilePath === oldPath) setActiveFilePath(targetPath);
      setRenamingPath(null);
      setRenameDraft('');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Rename failed');
    }
  };

  const handleDeleteEntry = async (entryPath: string) => {
    try {
      const res = await api.deleteServiceFile(service.id, entryPath, currentDir);
      setFiles(res.files);
      if (activeFilePath === entryPath) {
        setActiveFilePath('');
        setActiveFileContent('');
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const envVars: Record<string, string> = {};
      for (const row of envRows) {
        const k = row.key.trim();
        if (k && /^[A-Za-z0-9_.-]{1,50}$/.test(k)) {
          envVars[k] = row.value;
        }
      }
      const res = await api.updateServiceSettings(service.id, {
        name: srvName.trim(),
        startupCommand: startupCommand.trim(),
        mainFile: mainFile.trim(),
        runtime,
        autoRestart,
        envVars,
      });
      onServiceUpdated(res.service);
      onNotice(isAr ? 'تم حفظ إعدادات الخادم ومتغيرات البيئة ✓' : 'Server settings saved ✓');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
      {/* Header + Power Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h3 className="text-lg font-bold text-[var(--text-primary)]">{service.name}</h3>
          <p className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
            {service.ip}:{service.port} · {service.cpuSpec} · {service.ramGb} GB RAM ·{' '}
            {service.startupCommand || `node ${service.mainFile || 'app.js'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={service.liveUrl || `/sites/${service.id}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{isAr ? 'فتح الموقع الحي' : 'Open Live Site'}</span>
          </a>
          <button
            type="button"
            onClick={() => handlePower('start')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isAr ? 'تشغيل' : 'Start'}</span>
          </button>
          <button
            type="button"
            onClick={() => handlePower('restart')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isAr ? 'إعادة تشغيل' : 'Restart'}</span>
          </button>
          <button
            type="button"
            onClick={() => handlePower('stop')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Square className="w-3.5 h-3.5" />
            <span>{isAr ? 'إيقاف' : 'Stop'}</span>
          </button>
          {service.isFree && (
            <button
              type="button"
              onClick={() => handlePower('renew')}
              className="px-3 py-1.5 text-xs font-medium text-[var(--brand-accent)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {isAr ? 'تجديد +24 ساعة' : 'Renew +24h'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'حذف' : 'Delete'}</span>
          </button>
        </div>
      </div>

      {/* Hosting Panel Tabs (Like Pterodactyl: Files / Console / Startup & Settings) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
        <button
          type="button"
          onClick={() => setSubTab('files')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'files'
              ? 'bg-[var(--brand-accent)] text-white'
              : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          <span>{isAr ? 'مدير وإضافة الملفات' : 'File Manager'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'settings'
              ? 'bg-[var(--brand-accent)] text-white'
              : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>{isAr ? 'الإعدادات والتشغيل (.env / Startup)' : 'Startup & Settings'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('console')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'console'
              ? 'bg-[var(--brand-accent)] text-white'
              : 'bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>{isAr ? 'الكونسول المباشر' : 'Console'}</span>
        </button>
      </div>

      {/* TAB 1: FILE MANAGER (Upload + Folders + New File + Editor) */}
      {subTab === 'files' && (
        <div className="space-y-4">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono" dir="ltr">
              <span className="text-[var(--text-muted)]">/home/container{currentDir ? `/${currentDir}` : ''}</span>
              {currentDir && (
                <button
                  type="button"
                  onClick={handleGoUpDir}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>..</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => handleUploadFiles(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? '...' : isAr ? 'رفع ملفات من جهازك' : 'Upload Files'}</span>
              </button>

              <button
                type="button"
                onClick={() => loadFiles(currentDir, activeFilePath)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Left Sidebar: Files, Folders, Add File, Add Folder */}
            <div className="md:col-span-5 space-y-3">
              {/* Create Folder + Create File */}
              <div className="grid grid-cols-1 gap-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder={isAr ? 'اسم ملف جديد (مثل: bot.js)' : 'New file (e.g. bot.js)'}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newFileName.trim();
                      if (!clean) return;
                      const fullPath = currentDir ? `${currentDir}/${clean}` : clean;
                      setActiveFilePath(fullPath);
                      setActiveFileContent('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'ملف' : 'File'}</span>
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder={isAr ? 'مجلد جديد (مثل: commands)' : 'New folder (e.g. src)'}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={handleCreateFolder}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'مجلد' : 'Folder'}</span>
                  </button>
                </div>
              </div>

              {/* Directory Listing */}
              <div className="border border-[var(--border-hairline)] rounded-lg divide-y divide-[var(--border-hairline)] bg-[var(--bg-soft)]/50 max-h-80 overflow-y-auto">
                {files.length === 0 ? (
                  <div className="p-4 text-xs text-[var(--text-muted)] text-center">
                    {isAr ? 'المجلد فارغ — أضف ملفاً أو ارفع من جهازك' : 'Directory empty'}
                  </div>
                ) : (
                  files.map((entry) => (
                    <div
                      key={entry.path}
                      className={`px-3 py-2 text-xs font-mono space-y-1.5 ${
                        activeFilePath === entry.path
                          ? 'bg-[var(--brand-accent)]/20 text-[var(--text-primary)] font-bold'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEntry(entry)}
                          className="flex items-center gap-2 truncate text-start flex-1 cursor-pointer hover:text-[var(--text-primary)]"
                          dir="ltr"
                        >
                          {entry.type === 'dir' ? (
                            <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          ) : (
                            <FileCode2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          )}
                          <span className="truncate">{entry.name}</span>
                          {entry.type === 'file' && (
                            <span className="text-[10px] opacity-60 shrink-0">{entry.size}B</span>
                          )}
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {entry.type === 'file' && (
                            <button
                              type="button"
                              title={isAr ? 'تحميل' : 'Download'}
                              onClick={() => handleDownloadFile(entry)}
                              className="p-1 text-[var(--text-muted)] hover:text-sky-400 cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            title={isAr ? 'إعادة تسمية' : 'Rename'}
                            onClick={() => {
                              setRenamingPath(entry.path);
                              setRenameDraft(entry.name);
                            }}
                            className="p-1 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title={isAr ? 'حذف' : 'Delete'}
                            onClick={() => handleDeleteEntry(entry.path)}
                            className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {renamingPath === entry.path && (
                        <div className="flex gap-1 pt-1" dir="ltr">
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            className="flex-1 px-2 py-1 text-[11px] rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleConfirmRename(entry.path)}
                            className="px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 rounded cursor-pointer"
                          >
                            OK
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Right Pane: Code Editor */}
            <div className="md:col-span-7 space-y-2">
              <div
                className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--text-muted)]"
                dir="ltr"
              >
                <span className="truncate">
                  {newFileName.trim()
                    ? currentDir
                      ? `${currentDir}/${newFileName.trim()}`
                      : newFileName.trim()
                    : activeFilePath || 'index.html'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {autoSaveFileState !== 'idle' && (
                    <span className="text-[11px] font-semibold text-emerald-400">
                      {autoSaveFileState === 'saving'
                        ? isAr
                          ? 'حفظ تلقائي...'
                          : 'Saving...'
                        : isAr
                          ? '✓ محفوظ تلقائياً'
                          : '✓ Auto-saved'}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={savingFile}
                    onClick={handleSaveFile}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingFile ? '...' : isAr ? 'حفظ الملف' : 'Save File'}</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={12}
                value={activeFileContent}
                onChange={(e) => setActiveFileContent(e.target.value)}
                placeholder={isAr ? 'اكتب محتوى الملف أو الكود هنا...' : 'Write file contents here...'}
                className="w-full p-3.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[#0a131d] text-[#d6e2ef] focus:outline-none focus:border-[var(--brand-accent)]"
                dir="ltr"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STARTUP & SERVER SETTINGS (Pterodactyl Style) */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                {isAr ? 'اسم الخادم' : 'Server Name'}
              </label>
              <input
                type="text"
                value={srvName}
                onChange={(e) => setSrvName(e.target.value)}
                required
                minLength={2}
                maxLength={40}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                {isAr ? 'بيئة التشغيل (Runtime)' : 'Runtime Image'}
              </label>
              <select
                value={runtime}
                onChange={(e) =>
                  setRuntime(e.target.value as 'nodejs-22' | 'nodejs-20' | 'static-web')
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              >
                <option value="nodejs-22">Node.js 22 LTS (Bots & APIs)</option>
                <option value="nodejs-20">Node.js 20 LTS (Legacy Support)</option>
                <option value="static-web">Static HTML / CSS / JS Web</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                {isAr ? 'الملف الرئيسي (Main / Entry File)' : 'Main Entry File'}
              </label>
              <input
                type="text"
                value={mainFile}
                onChange={(e) => setMainFile(e.target.value)}
                placeholder="app.js"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                {isAr ? 'أمر التشغيل (Startup Command)' : 'Startup Command'}
              </label>
              <input
                type="text"
                value={startupCommand}
                onChange={(e) => setStartupCommand(e.target.value)}
                placeholder="node app.js"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoRestart}
              onChange={(e) => setAutoRestart(e.target.checked)}
              className="rounded border-[var(--border-hairline)]"
            />
            <span>
              {isAr
                ? 'تشغيل وإعادة إحياء تلقائي (Auto-Restart 24/7) عند توقف العملية'
                : 'Enable Auto-Restart on crash'}
            </span>
          </label>

          {/* Environment Variables Key-Value Editor */}
          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'متغيرات البيئة (.env Variables)' : 'Environment Variables (.env)'}
              </span>
              <button
                type="button"
                onClick={() => setEnvRows((prev) => [...prev, { key: '', value: '' }])}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--brand-accent)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة متغير' : 'Add Variable'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {envRows.map((row, idx) => (
                <div key={idx} className="flex gap-2" dir="ltr">
                  <input
                    type="text"
                    value={row.key}
                    onChange={(e) =>
                      setEnvRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                      )
                    }
                    placeholder="KEY"
                    className="w-1/3 px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={row.value}
                    onChange={(e) =>
                      setEnvRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    placeholder="VALUE"
                    className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setEnvRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            {autoSaveSettingsState !== 'idle' && (
              <span className="text-xs font-semibold text-emerald-400">
                {autoSaveSettingsState === 'saving'
                  ? isAr
                    ? 'جارٍ الحفظ التلقائي...'
                    : 'Auto-saving...'
                  : isAr
                    ? '✓ تم الحفظ تلقائياً'
                    : '✓ Auto-saved'}
              </span>
            )}
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {savingSettings
                  ? '...'
                  : isAr
                    ? 'حفظ إعدادات الاستضافة'
                    : 'Save Startup & Settings'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: INTERACTIVE TERMINAL CONSOLE */}
      {subTab === 'console' && (
        <div className="space-y-3">
          <div className="text-xs font-semibold text-[var(--text-muted)]">
            {isAr
              ? 'الكونسول المباشر (جرّب: ls, mkdir src, cat app.js, node app.js, npm start, status, env, clear)'
              : 'Live Server Console (try: ls, mkdir src, cat app.js, node app.js, npm start, status, env, clear)'}
          </div>
          <div
            className="h-64 overflow-y-auto rounded-lg bg-[#0a131d] border border-[var(--border-hairline)] p-4 font-mono text-xs text-[#d6e2ef] space-y-1"
            dir="ltr"
          >
            {service.logs.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
          <form onSubmit={handleRunTerminal} className="flex gap-2">
            <input
              type="text"
              value={terminalCmd}
              onChange={(e) => setTerminalCmd(e.target.value)}
              placeholder={service.startupCommand || `node ${service.mainFile || 'app.js'}`}
              className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {isAr ? 'تنفيذ' : 'Run'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
