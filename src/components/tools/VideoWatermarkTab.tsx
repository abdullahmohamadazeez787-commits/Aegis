import { useEffect, useState, type ChangeEvent } from 'react';
import { Download, FileText, Film, Globe, Link2, Loader2, Sparkles, Trash2, Upload, Video } from 'lucide-react';
import type { Locale } from '../../types/cloud';
import { api } from '../../lib/api';

interface VideoWatermarkTabProps {
  locale: Locale;
}

type CleanCorner = 'tiktok-edges' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
type CleanMode = 'delogo' | 'crop';
type DownloaderMode = 'url' | 'video-file' | 'links-file';

interface VideoHistoryItem {
  id: string;
  title: string;
  sourceUrl: string;
  downloadUrl: string;
  platform: string;
  savedAt: string;
}

const VIDEO_HISTORY_KEY = 'aegis_video_history_v1';

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s"'<>)\]]+/gi) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;!?]+$/, '');
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
    if (out.length >= 25) break;
  }
  return out;
}

export function VideoWatermarkTab({ locale }: VideoWatermarkTabProps) {
  const isAr = locale === 'ar';
  const [mode, setMode] = useState<DownloaderMode>('url');

  // 1. Video / Website URL State
  const [videoUrl, setVideoUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [urlResult, setUrlResult] = useState<{
    title: string;
    author?: string;
    durationSec?: number;
    coverUrl?: string;
    downloadUrl: string;
    previewUrl: string;
    platform: string;
    candidates?: Array<{
      label: string;
      url: string;
      downloadUrl: string;
      previewUrl: string;
    }>;
  } | null>(null);
  const [selectedCandidateIdx, setSelectedCandidateIdx] = useState(0);

  // 2. Device Video Upload Clean State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [cleanMode, setCleanMode] = useState<CleanMode>('delogo');
  const [cleanCorner, setCleanCorner] = useState<CleanCorner>('tiktok-edges');
  const [cleaningUpload, setCleaningUpload] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cleanedBlobUrl, setCleanedBlobUrl] = useState<string | null>(null);

  // 3. Links File Batch State
  const [linksFileName, setLinksFileName] = useState('');
  const [extractedLinks, setExtractedLinks] = useState<string[]>([]);
  const [linksFileError, setLinksFileError] = useState<string | null>(null);

  // Local history
  const [history, setHistory] = useState<VideoHistoryItem[]>(() => {
    try {
      const raw = window.localStorage?.getItem(VIDEO_HISTORY_KEY);
      return raw ? (JSON.parse(raw) as VideoHistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage?.setItem(VIDEO_HISTORY_KEY, JSON.stringify(history.slice(0, 12)));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  const runFetchFromUrl = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setUrlError(isAr ? 'الرجاء لصق رابط الفيديو أو الموقع أولاً.' : 'Please paste a video or website URL first.');
      return;
    }
    setFetchingUrl(true);
    setUrlError(null);
    setUrlResult(null);
    setSelectedCandidateIdx(0);
    try {
      const res = await api.fetchNoWatermarkVideo(trimmed);
      setUrlResult(res);
      setHistory((prev) => [
        {
          id: `vh_${Date.now()}`,
          title: res.title || 'Clean Video',
          sourceUrl: trimmed,
          downloadUrl: res.downloadUrl,
          platform: res.platform,
          savedAt: new Date().toISOString(),
        },
        ...prev.filter((h) => h.sourceUrl !== trimmed),
      ].slice(0, 12));
    } catch (err) {
      setUrlError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر جلب الفيديو بدون علامة مائية من هذا الرابط أو الموقع.'
            : 'Failed to fetch clean video from this URL or website.'
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleVideoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setUploadError(null);
    if (cleanedBlobUrl) {
      URL.revokeObjectURL(cleanedBlobUrl);
      setCleanedBlobUrl(null);
    }
    if (file && file.size > 40 * 1024 * 1024) {
      setUploadError(isAr ? 'الحد الأقصى لحجم الفيديو المرفوع هو 40 ميجابايت.' : 'Max upload size is 40 MB.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleCleanUploadedVideo = async () => {
    if (!selectedFile) {
      setUploadError(isAr ? 'اختر ملف فيديو من جهازك أولاً.' : 'Select a video file from your device first.');
      return;
    }
    setCleaningUpload(true);
    setUploadError(null);
    if (cleanedBlobUrl) {
      URL.revokeObjectURL(cleanedBlobUrl);
      setCleanedBlobUrl(null);
    }
    try {
      const blob = await api.cleanUploadedVideo(selectedFile, cleanMode, cleanCorner);
      const nextUrl = URL.createObjectURL(blob);
      setCleanedBlobUrl(nextUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر معالجة الفيديو وإزالة العلامة المائية.'
            : 'Failed to clean uploaded video.'
      );
    } finally {
      setCleaningUpload(false);
    }
  };

  const handleLinksFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setLinksFileError(null);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setLinksFileError(isAr ? 'الحد الأقصى لحجم ملف الروابط 2 ميجابايت.' : 'Max links file size is 2 MB.');
      return;
    }
    try {
      const text = await file.text();
      const found = extractUrlsFromText(text);
      setLinksFileName(file.name);
      setExtractedLinks(found);
      if (found.length === 0) {
        setLinksFileError(isAr ? 'لم يتم العثور على روابط https:// صالحة داخل الملف.' : 'No https:// links found inside file.');
      }
    } catch {
      setLinksFileError(isAr ? 'تعذر قراءة الملف المحدد.' : 'Unable to read selected file.');
    }
  };

  const activeCandidate =
    urlResult?.candidates && urlResult.candidates[selectedCandidateIdx]
      ? urlResult.candidates[selectedCandidateIdx]
      : null;
  const activeDownloadUrl = activeCandidate?.downloadUrl || urlResult?.downloadUrl || '';
  const activePreviewUrl = activeCandidate?.previewUrl || urlResult?.previewUrl || '';

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {isAr ? 'تنزيل الفيديوهات بدون علامة مائية (رابط / موقع / ملف)' : 'No-Watermark Video Downloader (Link, Website, File)'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {isAr
                ? 'حمّل أي فيديو بجودة أصلية بدون علامة مائية عبر رابط الفيديو أو رابط أي موقع ويب أو برفع ملف فيديو / ملف روابط.'
                : 'Fetch clean watermark-free MP4 videos from TikTok/X/direct links, extract videos from any webpage, or upload a video/links file.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
            {(
              [
                { id: 'url', icon: Globe, ar: 'رابط فيديو أو موقع', en: 'Video / Site URL' },
                { id: 'video-file', icon: Upload, ar: 'رفع ملف فيديو', en: 'Upload Video' },
                { id: 'links-file', icon: FileText, ar: 'ملف روابط', en: 'Links File' },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                    mode === item.id
                      ? 'bg-[var(--brand-accent)] text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode 1: Video Link OR Any Website URL */}
        {mode === 'url' && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-[var(--text-muted)] absolute top-3 start-3 pointer-events-none" />
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/...  |  https://x.com/...  |  https://example.com/page"
                  dir="ltr"
                  className="w-full ps-9 pe-3.5 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
              <button
                type="button"
                disabled={fetchingUrl}
                onClick={() => void runFetchFromUrl(videoUrl)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] text-white cursor-pointer disabled:opacity-50"
              >
                {fetchingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>{fetchingUrl ? (isAr ? 'جاري السحب...' : 'Extracting...') : isAr ? 'سحب وتحميل نظيف' : 'Fetch Clean MP4'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Mode 2: Upload Video File to Strip Watermark */}
        {mode === 'video-file' && (
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  {isAr ? 'طريقة إزالة العلامة' : 'Removal Method'}
                </span>
                <select
                  value={cleanMode}
                  onChange={(e) => setCleanMode(e.target.value as CleanMode)}
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="delogo">
                    {isAr ? 'طمس ذكي لمكان الشعار (Delogo - يحافظ على المقاس)' : 'Smart Delogo (Keeps Full Frame)'}
                  </option>
                  <option value="crop">
                    {isAr ? 'قص الحواف النظيف (Clean Crop - يزيل شعارات الأطراف)' : 'Clean Edge Crop (Strips Border Logos)'}
                  </option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  {isAr ? 'موقع العلامة المائية' : 'Watermark Corner'}
                </span>
                <select
                  value={cleanCorner}
                  onChange={(e) => setCleanCorner(e.target.value as CleanCorner)}
                  disabled={cleanMode === 'crop'}
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] disabled:opacity-50"
                >
                  <option value="tiktok-edges">{isAr ? 'زوايا تيك توك وريلز (أعلى يسار + أسفل يمين)' : 'TikTok / Reels Corners'}</option>
                  <option value="bottom-right">{isAr ? 'أسفل اليمين' : 'Bottom Right'}</option>
                  <option value="bottom-left">{isAr ? 'أسفل اليسار' : 'Bottom Left'}</option>
                  <option value="top-right">{isAr ? 'أعلى اليمين' : 'Top Right'}</option>
                  <option value="top-left">{isAr ? 'أعلى اليسار' : 'Top Left'}</option>
                </select>
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <label className="flex-1 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-soft)] cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <span className="inline-flex items-center gap-2 truncate">
                  <Video className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
                  <span className="truncate">
                    {selectedFile
                      ? `${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)`
                      : isAr
                        ? 'اختر ملف فيديو (MP4 / MOV / WebM حتى 40MB)...'
                        : 'Select MP4/MOV/WebM video (up to 40MB)...'}
                  </span>
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm,video/*"
                  onChange={handleVideoFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={cleaningUpload || !selectedFile}
                onClick={() => void handleCleanUploadedVideo()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] text-white cursor-pointer disabled:opacity-50"
              >
                {cleaningUpload ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {cleaningUpload ? (isAr ? 'جاري التنظيف...' : 'Processing...') : isAr ? 'تنظيف وتحميل MP4' : 'Clean & Download'}
                </span>
              </button>
            </div>

            {uploadError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {uploadError}
              </div>
            )}

            {cleanedBlobUrl && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                    <Film className="w-4 h-4" />
                    <span>{isAr ? 'تمت إزالة العلامة المائية بنجاح!' : 'Watermark cleaned successfully!'}</span>
                  </div>
                  <a
                    href={cleanedBlobUrl}
                    download={`aegis-clean-${selectedFile?.name?.replace(/\.[^.]+$/, '') || 'video'}.mp4`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تنزيل الفيديو النظيف' : 'Save Clean Video'}</span>
                  </a>
                </div>
                <video
                  src={cleanedBlobUrl}
                  controls
                  playsInline
                  className="w-full max-h-[340px] rounded-lg bg-black border border-[var(--border-hairline)]"
                />
              </div>
            )}
          </div>
        )}

        {/* Mode 3: Upload Links Text / JSON / HTML File */}
        {mode === 'links-file' && (
          <div className="space-y-4 pt-2">
            <label className="flex items-center justify-between gap-2 px-4 py-3 rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-soft)] cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              <span className="inline-flex items-center gap-2 truncate">
                <FileText className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
                <span className="truncate">
                  {linksFileName
                    ? `${linksFileName} (${extractedLinks.length} ${isAr ? 'رابط' : 'links'})`
                    : isAr
                      ? 'ارفع ملف روابط (.txt / .json / .html / .csv) لاستخراج الفيديوهات وسحبها...'
                      : 'Upload links file (.txt / .json / .html / .csv) to extract & download videos...'}
                </span>
              </span>
              <input
                type="file"
                accept=".txt,.json,.html,.htm,.csv,text/*"
                onChange={(e) => void handleLinksFileUpload(e)}
                className="hidden"
              />
            </label>

            {linksFileError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {linksFileError}
              </div>
            )}

            {extractedLinks.length > 0 && (
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] divide-y divide-[var(--border-hairline)] max-h-60 overflow-y-auto">
                {extractedLinks.map((link) => (
                  <div key={link} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[11px] text-[var(--text-primary)] truncate" dir="ltr">
                      {link}
                    </span>
                    <button
                      type="button"
                      disabled={fetchingUrl}
                      onClick={() => {
                        setVideoUrl(link);
                        void runFetchFromUrl(link);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Download className="w-3 h-3" />
                      <span>{isAr ? 'سحب' : 'Fetch'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Shared URL Extraction Error & Result Card */}
        {urlError && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {urlError}
          </div>
        )}

        {urlResult && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {urlResult.title}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {urlResult.platform}
                  {urlResult.author ? ` · ${urlResult.author}` : ''}
                  {urlResult.durationSec ? ` · ${urlResult.durationSec}s` : ''}
                </div>
              </div>
              <a
                href={activeDownloadUrl}
                download="aegis-cloud-nowatermark.mp4"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تنزيل MP4 بدون علامة' : 'Download Clean MP4'}</span>
              </a>
            </div>

            {urlResult.candidates && urlResult.candidates.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {urlResult.candidates.map((cand, idx) => (
                  <button
                    key={`${cand.url}_${idx}`}
                    type="button"
                    onClick={() => setSelectedCandidateIdx(idx)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                      selectedCandidateIdx === idx
                        ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {cand.label || `Video #${idx + 1}`}
                  </button>
                ))}
              </div>
            )}

            <video
              key={activePreviewUrl}
              src={activePreviewUrl}
              poster={urlResult.coverUrl}
              controls
              playsInline
              className="w-full max-h-[360px] rounded-lg bg-black border border-[var(--border-hairline)]"
            />
          </div>
        )}
      </div>

      {/* Recent Extracted History (localStorage) */}
      {history.length > 0 && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-[var(--text-primary)]">
              {isAr ? `سجل الفيديوهات المحفوظة (${history.length})` : `Saved Video History (${history.length})`}
            </div>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex items-center gap-1 text-[11px] text-red-400 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>{isAr ? 'مسح السجل' : 'Clear'}</span>
            </button>
          </div>
          <div className="space-y-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[var(--text-primary)] truncate">{item.title}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] truncate" dir="ltr">
                    {item.platform} · {item.sourceUrl}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('url');
                      setVideoUrl(item.sourceUrl);
                      void runFetchFromUrl(item.sourceUrl);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded cursor-pointer"
                  >
                    {isAr ? 'إعادة سحب' : 'Re-fetch'}
                  </button>
                  <a
                    href={item.downloadUrl}
                    download="aegis-cloud-nowatermark.mp4"
                    className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded"
                  >
                    MP4
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
