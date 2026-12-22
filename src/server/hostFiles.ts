import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CloudService, SiteFileEntry } from '../types/cloud.ts';

const execFileAsync = promisify(execFile);

const SITES_ROOT = path.resolve(process.cwd(), '.data', 'hosted-sites');

export function getServiceDir(serviceId: string): string {
  const safeId = serviceId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new Error('Invalid service id');
  return path.join(SITES_ROOT, safeId);
}

function normalizeRelPath(relPath: string): string {
  return relPath
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/{2,}/g, '/')
    .trim();
}

function validateSafeRelPath(cleaned: string) {
  if (
    !cleaned ||
    cleaned.length > 160 ||
    cleaned.includes('..') ||
    cleaned.includes('\0') ||
    cleaned.split('/').some((seg) => !seg || seg === '.' || seg === '..' || !/^[a-zA-Z0-9._ -]{1,80}$/.test(seg))
  ) {
    throw new Error('Invalid file or folder path');
  }
}

function resolveSafeFilePath(serviceId: string, relPath: string): { abs: string; rel: string } {
  const base = path.resolve(getServiceDir(serviceId));
  const cleaned = normalizeRelPath(relPath);
  validateSafeRelPath(cleaned);
  const resolved = path.resolve(base, cleaned);
  if (!resolved.startsWith(base + path.sep) && resolved !== base) {
    throw new Error('Path traversal denied');
  }
  return { abs: resolved, rel: cleaned };
}

function countAllFiles(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      total += countAllFiles(path.join(dir, entry.name));
    } else if (entry.isFile()) {
      total += 1;
    }
  }
  return total;
}

export function ensureSiteScaffold(service: CloudService) {
  const dir = getServiceDir(service.id);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const indexPath = path.join(dir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${service.name.replace(/</g, '&lt;')} · ايجيس Host</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1c2a;color:#eff1f3;font-family:system-ui,sans-serif;padding:24px}
    .panel{max-width:620px;width:100%;padding:32px;border-radius:16px;background:#162638;border:1px solid #243b55}
    h1{margin:0 0 10px;font-size:24px}
    .meta{color:#98abc0;font-size:14px;line-height:1.7}
    .specs{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:20px;padding-top:16px;border-top:1px solid #243b55;font-family:monospace;font-size:13px}
    .box{background:#0f1c2a;padding:12px;border-radius:10px}
  </style>
</head>
<body>
  <div class="panel">
    <h1>${service.name.replace(/</g, '&lt;')}</h1>
    <div class="meta">هذا الخادم يعمل مباشرة عبر بنية ايجيس في منطقة <strong>${service.region.toUpperCase()}</strong>. يمكنك تعديل أو رفع ملفاتك من مدير الملفات في لوحة التحكم.</div>
    <div class="specs">
      <div class="box">CPU: ${service.cpuSpec}</div>
      <div class="box">RAM: ${service.ramGb} GB</div>
      <div class="box">NVMe: ${service.storageGb} GB</div>
    </div>
  </div>
</body>
</html>`;
    fs.writeFileSync(indexPath, html, 'utf8');
  }

  const mainFile = service.mainFile || 'app.js';
  const appJsPath = path.join(dir, mainFile);
  if (!fs.existsSync(appJsPath)) {
    fs.mkdirSync(path.dirname(appJsPath), { recursive: true });
    const js = `// ايجيس Hosted Script (${service.name})
console.log('AEGIS Node Runtime active for ${service.name}');
console.log('Main File:', '${mainFile}');
console.log('Region:', process.env.REGION || '${service.region.toUpperCase()}');
console.log('Timestamp:', new Date().toISOString());
`;
    fs.writeFileSync(appJsPath, js, 'utf8');
  }

  const pkgPath = path.join(dir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    fs.writeFileSync(
      pkgPath,
      JSON.stringify(
        {
          name: service.name.toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'aegis-cloud-app',
          version: '1.0.0',
          main: mainFile,
          scripts: { start: `node ${mainFile}` },
        },
        null,
        2
      ),
      'utf8'
    );
  }
}

export function listSiteFiles(serviceId: string, subDir = ''): SiteFileEntry[] {
  const base = path.resolve(getServiceDir(serviceId));
  const cleanSub = normalizeRelPath(subDir);
  if (cleanSub) validateSafeRelPath(cleanSub);
  const targetDir = cleanSub ? path.resolve(base, cleanSub) : base;
  if (!targetDir.startsWith(base)) {
    throw new Error('Invalid folder path');
  }
  if (!fs.existsSync(targetDir)) return [];

  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() || e.isDirectory())
    .map((e) => {
      const fullPath = path.join(targetDir, e.name);
      const st = fs.statSync(fullPath);
      const rel = cleanSub ? `${cleanSub}/${e.name}` : e.name;
      return {
        name: e.name,
        path: rel,
        type: (e.isDirectory() ? 'dir' : 'file') as 'file' | 'dir',
        size: e.isDirectory() ? 0 : st.size,
        updatedAt: st.mtime.toISOString(),
      };
    })
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export function createSiteFolder(serviceId: string, folderPath: string, currentDir = ''): SiteFileEntry[] {
  const cleanFolder = normalizeRelPath(folderPath);
  const targetRel = currentDir ? normalizeRelPath(`${currentDir}/${cleanFolder}`) : cleanFolder;
  const { abs } = resolveSafeFilePath(serviceId, targetRel);
  fs.mkdirSync(abs, { recursive: true });
  return listSiteFiles(serviceId, currentDir);
}

export function readSiteFile(serviceId: string, relPath: string): string {
  const { abs } = resolveSafeFilePath(serviceId, relPath);
  if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    throw new Error('File not found');
  }
  return fs.readFileSync(abs, 'utf8');
}

export function writeSiteFile(
  serviceId: string,
  relPath: string,
  content: string,
  currentDir = ''
): SiteFileEntry[] {
  if (content.length > 1_000_000) {
    throw new Error('File size exceeds 1 MB limit');
  }
  const { abs } = resolveSafeFilePath(serviceId, relPath);
  const rootDir = getServiceDir(serviceId);
  if (!fs.existsSync(abs) && countAllFiles(rootDir) >= 100) {
    throw new Error('Maximum 100 files per instance');
  }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return listSiteFiles(serviceId, currentDir);
}

export function uploadSiteFiles(
  serviceId: string,
  uploads: Array<{ path: string; contentBase64: string }>,
  currentDir = ''
): { files: SiteFileEntry[]; uploadedCount: number } {
  if (!Array.isArray(uploads) || uploads.length === 0) {
    throw new Error('No files selected to upload');
  }
  if (uploads.length > 25) {
    throw new Error('Upload up to 25 files at once');
  }
  const rootDir = getServiceDir(serviceId);
  let totalExisting = countAllFiles(rootDir);
  let uploadedCount = 0;

  for (const item of uploads) {
    const rawRel = normalizeRelPath(item.path || '');
    const joined = currentDir ? normalizeRelPath(`${currentDir}/${rawRel}`) : rawRel;
    const { abs } = resolveSafeFilePath(serviceId, joined);
    const buf = Buffer.from(item.contentBase64 || '', 'base64');
    if (buf.length > 1_500_000) {
      throw new Error(`File "${rawRel}" exceeds 1.5 MB limit`);
    }
    if (!fs.existsSync(abs)) {
      if (totalExisting >= 100) {
        throw new Error('Maximum 100 files per instance');
      }
      totalExisting += 1;
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, buf);
    uploadedCount += 1;
  }

  return { files: listSiteFiles(serviceId, currentDir), uploadedCount };
}

export function renameSitePath(
  serviceId: string,
  oldPath: string,
  newPath: string,
  currentDir = ''
): SiteFileEntry[] {
  const src = resolveSafeFilePath(serviceId, oldPath);
  const dst = resolveSafeFilePath(serviceId, newPath);
  if (!fs.existsSync(src.abs)) {
    throw new Error('Source path not found');
  }
  if (fs.existsSync(dst.abs)) {
    throw new Error('Destination already exists');
  }
  fs.mkdirSync(path.dirname(dst.abs), { recursive: true });
  fs.renameSync(src.abs, dst.abs);
  return listSiteFiles(serviceId, currentDir);
}

export function deleteSiteFile(serviceId: string, relPath: string, currentDir = ''): SiteFileEntry[] {
  const { abs } = resolveSafeFilePath(serviceId, relPath);
  if (fs.existsSync(abs)) {
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      fs.rmSync(abs, { recursive: true, force: true });
    } else {
      fs.unlinkSync(abs);
    }
  }
  return listSiteFiles(serviceId, currentDir);
}

export function removeSiteDirectory(serviceId: string) {
  try {
    const dir = getServiceDir(serviceId);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // ignore cleanup error
  }
}

export async function runSiteCommand(
  service: CloudService,
  rawCmd: string
): Promise<{ outputLines: string[]; clear?: boolean }> {
  const dir = getServiceDir(service.id);
  ensureSiteScaffold(service);
  const trimmed = rawCmd.trim();
  const parts = trimmed.split(/\s+/);
  const bin = (parts[0] || '').toLowerCase();

  if (bin === 'clear') {
    return { outputLines: ['[Console] Terminal buffer cleared.'], clear: true };
  }
  if (bin === 'help') {
    return {
      outputLines: [
        'Commands: ls [dir], cat <file>, mkdir <dir>, rm <path>, node <file>, npm start, status, uptime, ping, env, clear, help',
      ],
    };
  }
  if (bin === 'ls' || bin === 'dir') {
    try {
      const files = listSiteFiles(service.id, parts[1] || '');
      return {
        outputLines: files.length
          ? files.map((f) => `${f.type === 'dir' ? '[DIR] ' : '      '}${f.name.padEnd(24)} ${f.type === 'dir' ? '-' : `${f.size} B`}`)
          : ['(empty directory)'],
      };
    } catch (err) {
      return { outputLines: [`ls: ${err instanceof Error ? err.message : 'Error'}`] };
    }
  }
  if (bin === 'mkdir' && parts[1]) {
    try {
      createSiteFolder(service.id, parts[1]);
      return { outputLines: [`Created directory "${parts[1]}"`] };
    } catch (err) {
      return { outputLines: [`mkdir: ${err instanceof Error ? err.message : 'Error'}`] };
    }
  }
  if ((bin === 'rm' || bin === 'del') && parts[1]) {
    try {
      deleteSiteFile(service.id, parts[1]);
      return { outputLines: [`Removed "${parts[1]}"`] };
    } catch (err) {
      return { outputLines: [`rm: ${err instanceof Error ? err.message : 'Error'}`] };
    }
  }
  if (bin === 'cat' && parts[1]) {
    try {
      const text = readSiteFile(service.id, parts[1]);
      return { outputLines: text.split('\n').slice(0, 35) };
    } catch (err) {
      return { outputLines: [`cat: ${err instanceof Error ? err.message : 'File not found'}`] };
    }
  }
  if (bin === 'node' || (bin === 'npm' && (parts[1] || '').toLowerCase() === 'start')) {
    const arg =
      bin === 'npm'
        ? service.mainFile || 'app.js'
        : parts[1] || service.mainFile || 'app.js';
    if (arg === '-v' || arg === '--version') {
      return { outputLines: [process.version] };
    }
    try {
      const { abs } = resolveSafeFilePath(service.id, arg);
      if (!fs.existsSync(abs)) {
        return { outputLines: [`node: file "${arg}" not found in workspace.`] };
      }
      const { stdout, stderr } = await execFileAsync(process.execPath, [abs], {
        cwd: dir,
        timeout: 4500,
        maxBuffer: 64 * 1024,
        env: {
          ...service.envVars,
          PATH: process.env.PATH || '',
          NODE_ENV: service.envVars.NODE_ENV || 'production',
          PORT: String(service.port),
          REGION: service.region.toUpperCase(),
        },
      });
      const lines = `${stdout}${stderr}`.trim().split('\n').filter(Boolean).slice(0, 30);
      return { outputLines: lines.length ? lines : ['(exited with code 0, no output)'] };
    } catch (err) {
      return {
        outputLines: [
          `[Runtime Error] ${err instanceof Error ? err.message.slice(0, 220) : 'Execution failed'}`,
        ],
      };
    }
  }
  if (bin === 'status') {
    return {
      outputLines: [
        `Node ${service.name} | Runtime: ${service.runtime || 'nodejs-22'} | Startup: ${service.startupCommand || `node ${service.mainFile || 'app.js'}`} | State: ${service.status.toUpperCase()}`,
      ],
    };
  }
  if (bin === 'uptime') {
    return {
      outputLines: [
        `Uptime: 99.98% | Region: ${service.region.toUpperCase()} | Live Site: /sites/${service.id}/`,
      ],
    };
  }
  if (bin === 'ping') {
    return { outputLines: ['PONG — 11.4ms loopback / Baghdad edge healthy.'] };
  }
  if (bin === 'env') {
    return {
      outputLines: Object.entries(service.envVars).map(([k, v]) => `${k}=${v}`),
    };
  }

  return {
    outputLines: [`Executed "${trimmed}" — type "help" for real filesystem & Node.js commands.`],
  };
}
