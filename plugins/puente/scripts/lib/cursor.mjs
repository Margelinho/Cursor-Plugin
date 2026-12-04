// Cómo encontrar y ejecutar cursor-agent (el CLI de Cursor).
// La búsqueda en Windows está adaptada de freema/cursor-plugin-cc (MIT, Tomas Grasl).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, win32 } from 'node:path';

const VERSION_DIR_RE = /^(\d{4})\.(\d{1,2})\.(\d{1,2})(?:-(\d{2})-(\d{2})-(\d{2}))?-[a-f0-9]+$/;

function sortVersionDirs(names) {
  return names
    .map((name) => ({ name, m: VERSION_DIR_RE.exec(name) }))
    .filter((v) => v.m)
    .map((v) => ({ name: v.name, key: v.m.slice(1, 7).map((p) => Number(p ?? 0)) }))
    .sort((a, b) => {
      for (let i = 0; i < a.key.length; i++) if (a.key[i] !== b.key[i]) return b.key[i] - a.key[i];
      return 0;
    })
    .map((v) => v.name);
}

// Windows: cursor-agent se instala como un .cmd/.ps1 que lanza node.exe + index.js.
// Node no puede lanzar un .cmd sin shell, así que se lanza directamente lo que hay detrás.
function resolveWindowsInstall(root) {
  const dirs = [root];
  try {
    const names = readdirSync(join(root, 'versions'), { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
    for (const name of sortVersionDirs(names)) dirs.push(join(root, 'versions', name));
  } catch {
    /* sin carpeta versions */
  }
  for (const dir of dirs) {
    const node = join(dir, 'node.exe');
    const entry = join(dir, 'index.js');
    if (existsSync(node) && existsSync(entry)) return { command: node, args: [entry] };
  }
  return null;
}

function resolveWindowsPath(p) {
  const ext = win32.extname(p).toLowerCase();
  if (ext === '.exe') return { command: p, args: [] };
  if (['.cmd', '.bat', '.ps1'].includes(ext)) return resolveWindowsInstall(win32.dirname(p));
  return null;
}

let cached = null;

export function resolveBin() {
  if (cached) return cached;
  const override = process.env.CURSOR_AGENT_BIN?.trim();
  if (override) {
    cached = (process.platform === 'win32' && resolveWindowsPath(override)) || { command: override, args: [] };
    return cached;
  }
  if (process.platform === 'win32') {
    const where = win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'where.exe');
    for (const name of ['cursor-agent', 'agent']) {
      const r = spawnSync(where, [`$PATH:${name}`], { encoding: 'utf8' });
      if (r.status !== 0) continue;
      for (const line of r.stdout.split(/\r?\n/)) {
        const found = line.trim() && resolveWindowsPath(line.trim());
        if (found) return (cached = found);
      }
    }
    const lad = process.env.LOCALAPPDATA;
    const found = lad ? resolveWindowsInstall(join(lad, 'cursor-agent')) : null;
    if (found) return (cached = found);
    return null;
  }
  for (const name of ['cursor-agent', 'agent']) {
    const r = spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return (cached = { command: r.stdout.trim(), args: [] });
  }
  return null;
}

/** Ejecuta cursor-agent con argumentos simples (setup, list-models, status). */
export function runSimple(args, timeoutMs = 20000) {
  const bin = resolveBin();
  if (!bin) return { ok: false, stdout: '', stderr: 'cursor-agent no encontrado' };
  const r = spawnSync(bin.command, [...bin.args, ...args], { encoding: 'utf8', timeout: timeoutMs, windowsHide: true });
  return { ok: r.status === 0, stdout: r.stdout || '', stderr: (r.stderr || '') + (r.error ? String(r.error) : '') };
}

/**
 * Ejecuta una tarea en modo headless. El prompt viaja por stdin (Windows limita
 * la línea de comandos a ~32k caracteres).
 * @param {{prompt:string, model:string, cwd:string, write:boolean, mode?:string, resume?:string, timeoutMin:number}} o
 */
export function runTask(o) {
  const bin = resolveBin();
  if (!bin) return Promise.reject(new Error('cursor-agent no encontrado. Ejecuta /puente:setup.'));
  const args = ['-p', '--output-format', 'json', '--trust', '--model', o.model];
  if (o.write) args.push('--force');
  if (o.mode) args.push('--mode', o.mode);
  if (o.resume) args.push(`--resume=${o.resume}`);
  return new Promise((resolve) => {
    const child = spawn(bin.command, [...bin.args, ...args], { cwd: o.cwd, windowsHide: true });
    let out = '';
    let err = '';
    let timedOut = false;
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    const t = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      setTimeout(() => child.exitCode === null && child.kill('SIGKILL'), 5000);
    }, o.timeoutMin * 60000);
    child.on('error', (e) => (err += String(e)));
    child.on('close', (code) => {
      clearTimeout(t);
      resolve({ code, stdout: out, stderr: err, timedOut, args: args.filter((a) => a !== o.prompt) });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(o.prompt);
  });
}

/** Extrae {texto, sesion, error} de la salida JSON de cursor-agent. */
export function parseResult(stdout) {
  const lines = stdout.trim().split(/\r?\n/).reverse();
  for (const line of lines) {
    try {
      const j = JSON.parse(line);
      if (j && typeof j === 'object' && ('result' in j || j.type === 'result')) {
        return { texto: j.result ?? '', sesion: j.session_id || j.chatId || null, error: !!j.is_error };
      }
    } catch {
      /* línea no JSON */
    }
  }
  return { texto: stdout.trim(), sesion: null, error: false };
}
