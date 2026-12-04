// Ayudas de git: respaldo antes de cada tarea, archivos cambiados y deshacer.
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

export function git(cwd, args, input) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', input, windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, out: (r.stdout || '').trimEnd(), err: (r.stderr || '').trim() };
}

export function repoRoot(cwd) {
  const r = git(cwd, ['rev-parse', '--show-toplevel']);
  return r.ok ? r.out : null;
}

/** Rama actual ('' si HEAD está suelto). */
export function branch(root) {
  return git(root, ['branch', '--show-current']).out.trim();
}

/** Mapa ruta -> código de estado (porcelain), incluyendo archivos nuevos. */
export function status(root) {
  const r = git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  const map = new Map();
  if (!r.ok || !r.out) return map;
  const parts = r.out.split('\0').filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const code = parts[i].slice(0, 2);
    const path = parts[i].slice(3);
    if (code[0] === 'R' || code[0] === 'C') i++; // el siguiente es la ruta original
    if (path.startsWith('.puente/')) continue;
    map.set(path, code);
  }
  return map;
}

/** Hash de contenido de cada archivo del working tree, para detectar qué tocó Cursor. */
export function fingerprint(root, paths) {
  const fp = new Map();
  if (!paths.length) return fp;
  const r = git(root, ['hash-object', '--stdin-paths'], paths.join('\n') + '\n');
  const hashes = r.ok ? r.out.split('\n') : [];
  paths.forEach((p, i) => fp.set(p, hashes[i] || 'missing'));
  return fp;
}

/**
 * Respaldo sin tocar tu historial ni tu working tree: un commit "suelto" con el
 * estado actual (incluye archivos nuevos), guardado en refs/puente/<id>.
 */
export function snapshot(root, id, { keepRef = true, message } = {}) {
  const head = git(root, ['rev-parse', '--verify', 'HEAD']);
  const gitDir = git(root, ['rev-parse', '--absolute-git-dir']).out;
  const tmpIndex = resolve(gitDir, `puente-index-${id}`);
  const env = { ...process.env, GIT_INDEX_FILE: tmpIndex };
  const run = (args) => {
    const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', env, windowsHide: true });
    return { ok: r.status === 0, out: (r.stdout || '').trim(), err: r.stderr };
  };
  if (head.ok) run(['read-tree', 'HEAD']);
  const add = run(['add', '-A']); // .puente/ queda fuera por .git/info/exclude
  const tree = run(['write-tree']);
  rmSync(tmpIndex, { force: true });
  if (!add.ok || !tree.ok) return null;
  const args = ['commit-tree', tree.out, '-m', message || `puente: respaldo antes de la tarea ${id}`];
  if (head.ok) args.splice(2, 0, '-p', head.out);
  const c = git(root, args);
  if (!c.ok) return null;
  if (keepRef) git(root, ['update-ref', `refs/puente/${id}`, c.out]);
  return c.out;
}

/** ¿Existe la ruta dentro del commit de respaldo? */
export function existsIn(root, commit, path) {
  return git(root, ['cat-file', '-e', `${commit}:${path}`]).ok;
}

/** Foto del estado actual (incluye archivos nuevos) sin guardar ref. */
export function current(root) {
  return snapshot(root, `ahora-${Date.now()}`, { keepRef: false, message: 'puente: estado actual' });
}

export function diffStat(root, from, to) {
  const r = git(root, ['diff', '--stat', from, to]);
  return r.ok ? r.out : '';
}

/** Ruta de .git/info/exclude, para que .puente/ no se suba (sin tocar tu .gitignore). */
export function excludePath(root) {
  const p = git(root, ['rev-parse', '--git-path', 'info/exclude']);
  return p.ok ? resolve(root, p.out) : null;
}

/** Vuelve un archivo al estado del respaldo, o lo borra si no existía. */
export function restorePath(root, commit, path) {
  if (existsIn(root, commit, path)) {
    return git(root, ['restore', `--source=${commit}`, '--worktree', '--', path]).ok;
  }
  try {
    rmSync(resolve(root, path), { force: true });
    return true;
  } catch {
    return false;
  }
}
