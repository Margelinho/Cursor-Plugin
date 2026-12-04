#!/usr/bin/env node
// puente: Claude piensa, Cursor construye, Claude revisa.
// Uso: node puente.mjs <comando> [opciones]
//   setup [--modelos] [--init]        revisa Node, git y cursor-agent; --init crea AGENTS.md y .puente/config.json
//   construir --pedido <archivo> [--rama r] [--model m] [--continuar <id>] [--timeout min]
//   revisar [--tarea <id>|--base <ref>] [--cuestionar] [--enfoque "..."] [--model m]
//   preguntar --pedido <archivo> | "pregunta"  [--model m]
//   cuenta                            cuenta de GitHub, remote y llave SSH del repo
//   historial [n]                     últimas tareas delegadas
//   deshacer <id>                     devuelve los archivos que tocó una tarea a su estado anterior
//   modelo [valor]                    muestra o fija el modelo por defecto del proyecto
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, appendFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { resolveBin, runSimple, runTask, parseResult } from './lib/cursor.mjs';
import * as G from './lib/git.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = resolve(HERE, '..');

// Atajos de modelos. Cualquier otro id se pasa tal cual a Cursor.
// La lista real depende de tu cuenta: /puente:setup --modelos
const ALIAS = {
  composer: 'composer-2.5',
  rapido: 'composer-2.5-fast',
  fast: 'composer-2.5-fast',
  sonnet: 'claude-4.6-sonnet-medium',
  opus: 'claude-opus-4-7-high',
  gpt: 'gpt-5.3-codex',
  codex: 'gpt-5.3-codex',
  gemini: 'gemini-3.1-pro',
  grok: 'grok-4.7-high-fast',
  'grok-4.7': 'grok-4.7-high-fast', // id viejo que Cursor no reconoce
  auto: 'auto',
};

// Grok 4.7 High Fast. Requiere un plan de pago de Cursor; con el plan gratis usa `auto`.
const MODELO_DEFECTO = 'grok-4.7-high-fast';
const CONFIG_DEFECTO = { modelo: MODELO_DEFECTO, modeloRevision: '', timeoutMin: 9, ramasProhibidas: [] };

// Archivos que genera Python al compilar: no cuentan como cambios de Cursor.
const esBasura = (p) => /(^|\/)__pycache__\//.test(p) || /\.py[co]$/.test(p);

/** ¿Cursor rechazó el modelo porque el plan de la cuenta no lo incluye? */
const esErrorDePlan = (texto) => /model unavailable on|not available on (your|the)? ?\w* ?plan|upgrade your plan/i.test(texto || '');

/** Si el error es por el modelo, explica qué hacer. */
function pistaModelo(texto, model) {
  if (!/model/i.test(texto || '')) return '';
  if (!/cannot use this model|not (found|available|supported|allowed)|invalid|unknown|unavailable|no est[aá] disponible|upgrade|plan/i.test(texto)) return '';
  return `\n💡 El modelo \`${model}\` no existe o no está disponible en tu cuenta de Cursor. Mira los ids con \`/puente:setup --modelos\` y cámbialo con \`/puente:modelo <id>\`. Con el plan gratis de Cursor solo funciona bien \`/puente:modelo auto\`.`;
}

/** Error de Cursor resumido: el de modelo inexistente trae la lista entera de modelos. */
function resumenError(stderr) {
  const t = (stderr || '').trim();
  const m = t.match(/Cannot use this model: ([^.\s]+)/);
  if (m) return `Cursor no reconoce el modelo ${m[1]}.`;
  return t.slice(-2000);
}

// ---------- utilidades ----------
function parseArgs(argv) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=', 2);
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[k] = argv[++i];
      else flags[k] = true;
    } else rest.push(a);
  }
  return { flags, rest };
}

function die(msg, code = 1) {
  process.stdout.write(`❌ ${msg}\n`);
  process.exit(code);
}

function needRepo() {
  const root = G.repoRoot(process.cwd());
  if (!root) die('Esta carpeta no es un repositorio git. Ejecuta `git init` primero: el respaldo y el deshacer dependen de git.');
  return root;
}

function puenteDir(root) {
  const d = join(root, '.puente');
  mkdirSync(join(d, 'tareas'), { recursive: true });
  mkdirSync(join(d, 'pedidos'), { recursive: true });
  const ex = G.excludePath(root);
  if (ex) {
    const cur = existsSync(ex) ? readFileSync(ex, 'utf8') : '';
    if (!cur.split(/\r?\n/).includes('.puente/')) {
      mkdirSync(dirname(ex), { recursive: true });
      appendFileSync(ex, `${cur && !cur.endsWith('\n') ? '\n' : ''}.puente/\n`);
    }
  }
  return d;
}

function loadConfig(root) {
  const def = { ...CONFIG_DEFECTO, modelo: process.env.PUENTE_MODELO || MODELO_DEFECTO };
  if (!root) return def;
  const p = join(root, '.puente', 'config.json');
  if (!existsSync(p)) return def;
  try {
    return { ...def, ...JSON.parse(readFileSync(p, 'utf8')) };
  } catch {
    return def;
  }
}

function resolveModel(input, fallback) {
  const v = (input && input !== true ? String(input) : fallback || 'auto').trim();
  return ALIAS[v.toLowerCase()] ?? v;
}

function newId() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function readPrompt(flags, rest) {
  if (flags.pedido && flags.pedido !== true) {
    const p = resolve(process.cwd(), flags.pedido);
    if (!existsSync(p)) die(`No encuentro el archivo del pedido: ${p}`);
    return readFileSync(p, 'utf8');
  }
  const t = rest.join(' ').trim();
  if (!t) die('Falta el pedido. Usa --pedido <archivo> o escribe el texto.');
  return t;
}

function snapshotState(root) {
  const st = G.status(root);
  return { st, fp: G.fingerprint(root, [...st.keys()]) };
}

function changedBetween(root, before) {
  const after = snapshotState(root);
  const paths = new Set([...before.st.keys(), ...after.st.keys()]);
  const changed = [];
  for (const p of paths) {
    const b = before.fp.get(p);
    const a = after.fp.get(p);
    if (esBasura(p)) continue;
    if (!before.st.has(p) || !after.st.has(p) || a !== b) changed.push(p);
  }
  return changed.sort();
}

function saveRecord(root, rec) {
  const d = puenteDir(root);
  const body = [
    '---',
    JSON.stringify(rec.meta, null, 2),
    '---',
    '',
    '## Pedido',
    '',
    rec.pedido.trim(),
    '',
    '## Respuesta de Cursor',
    '',
    (rec.respuesta || '(vacía)').trim(),
    '',
  ].join('\n');
  writeFileSync(join(d, 'tareas', `${rec.meta.id}.md`), body);
}

function loadRecord(root, id) {
  const p = join(root, '.puente', 'tareas', `${id}.md`);
  if (!existsSync(p)) return null;
  const txt = readFileSync(p, 'utf8');
  const m = txt.match(/^---\n([\s\S]*?)\n---/);
  try {
    return { meta: JSON.parse(m[1]), txt };
  } catch {
    return null;
  }
}

function listRecords(root) {
  const d = join(root, '.puente', 'tareas');
  if (!existsSync(d)) return [];
  return readdirSync(d)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .reverse()
    .map((f) => loadRecord(root, f.slice(0, -3)))
    .filter(Boolean);
}

// ---------- comandos ----------
function cmdSetup(flags) {
  const lines = ['# puente: revisión del entorno', ''];
  const nodeOk = Number(process.versions.node.split('.')[0]) >= 18;
  lines.push(`- Node.js: ${process.versions.node} ${nodeOk ? '✅' : '❌ (necesitas 18 o superior)'}`);
  const g = spawnSync('git', ['--version'], { encoding: 'utf8' });
  lines.push(`- git: ${g.status === 0 ? g.stdout.trim() + ' ✅' : '❌ no encontrado'}`);
  const bin = resolveBin();
  if (!bin) {
    lines.push('- cursor-agent: ❌ no encontrado');
    lines.push('');
    lines.push('Instálalo en PowerShell con:');
    lines.push('```powershell\nirm \'https://cursor.com/install?win32=true\' | iex\n```');
    lines.push('En Linux/Mac/WSL: `curl https://cursor.com/install -fsS | bash`. Luego abre una terminal nueva y ejecuta `cursor-agent login`.');
  } else {
    const v = runSimple(['--version']);
    lines.push(`- cursor-agent: ${(v.stdout || v.stderr).trim().split('\n')[0] || 'instalado'} ✅`);
    const s = runSimple(['status']);
    const st = (s.stdout + s.stderr).trim();
    const logged = /logged in|authenticated|sesi[oó]n iniciada/i.test(st) && !/not logged|no ha iniciado/i.test(st);
    lines.push(`- Sesión de Cursor: ${logged ? '✅ ' : '⚠️ '}${st.split('\n')[0] || 'desconocida'}`);
    if (!logged) lines.push('  Si no has iniciado sesión, ejecuta en tu terminal: `cursor-agent login`');
    if (flags.modelos) {
      let m = runSimple(['--list-models'], 30000);
      if (!m.ok) m = runSimple(['models'], 30000); // versiones nuevas del CLI
      lines.push('', '## Modelos disponibles en tu cuenta', '', '```', (m.stdout || m.stderr).trim(), '```');
    }
  }
  const root = G.repoRoot(process.cwd());
  const cfg = loadConfig(root);
  lines.push('', `- Repositorio: ${root || '(esta carpeta no es un repo git)'}`);
  lines.push(`- Modelo por defecto: \`${resolveModel(cfg.modelo)}\``);
  if (root) {
    const agents = existsSync(join(root, 'AGENTS.md'));
    lines.push(`- AGENTS.md (reglas del proyecto para Cursor): ${agents ? '✅' : 'no existe'}`);
    if (flags.init) {
      puenteDir(root);
      const cp = join(root, '.puente', 'config.json');
      if (!existsSync(cp)) writeFileSync(cp, JSON.stringify(CONFIG_DEFECTO, null, 2) + '\n');
      if (!agents) copyFileSync(join(PLUGIN_ROOT, 'plantillas', 'AGENTS.md'), join(root, 'AGENTS.md'));
      lines.push('', `Creado: .puente/config.json${agents ? '' : ' y AGENTS.md (complétalo con las reglas de este proyecto)'}.`);
    }
  }
  process.stdout.write(lines.join('\n') + '\n');
}

async function cmdConstruir(flags, rest) {
  const root = needRepo();
  if (!resolveBin()) die('cursor-agent no encontrado. Ejecuta /puente:setup para ver cómo instalarlo.');
  const cfg = loadConfig(root);
  const pedido = readPrompt(flags, rest);
  const model = resolveModel(flags.model, cfg.modelo);
  const rama = G.branch(root);
  if (flags.rama && flags.rama !== true && rama !== flags.rama) {
    die(`Estás en la rama \`${rama || '(sin rama)'}\`, pero la tarea es para \`${flags.rama}\`. Cambia de rama y vuelve a intentarlo. No envié nada a Cursor.`);
  }
  const prohibidas = Array.isArray(cfg.ramasProhibidas) ? cfg.ramasProhibidas : [];
  if (rama && prohibidas.some((b) => String(b).toLowerCase() === rama.toLowerCase())) {
    die(`La rama \`${rama}\` está en \`ramasProhibidas\` de .puente/config.json: aquí no se construye. Cambia a una rama de trabajo. No envié nada a Cursor.`);
  }
  const id = newId();
  puenteDir(root);

  let resume;
  if (flags.continuar && flags.continuar !== true) {
    const prev = loadRecord(root, flags.continuar);
    if (!prev?.meta.sesion) die(`No encuentro la sesión de Cursor de la tarea ${flags.continuar}.`);
    resume = prev.meta.sesion;
  }

  const before = snapshotState(root);
  const respaldo = G.snapshot(root, id);
  if (!respaldo) die('No pude crear el respaldo con git; no envío la tarea a Cursor.');

  const t0 = Date.now();
  const tarea = (m) => runTask({ prompt: pedido, model: m, cwd: root, write: true, resume, timeoutMin: Number(flags.timeout) || cfg.timeoutMin });
  let usado = model;
  let r = await tarea(usado);
  let res = parseResult(r.stdout);
  // Si el plan de Cursor no incluye el modelo y no se alcanzó a tocar nada, se reintenta una vez con `auto`.
  let rechazado = null;
  if (usado !== 'auto' && esErrorDePlan(`${r.stderr}\n${res.texto}`) && !changedBetween(root, before).length) {
    rechazado = usado;
    usado = 'auto';
    r = await tarea(usado);
    res = parseResult(r.stdout);
  }
  const changed = changedBetween(root, before);
  const seg = Math.round((Date.now() - t0) / 1000);
  const ok = r.code === 0 && !res.error && !r.timedOut;

  saveRecord(root, {
    meta: { id, fecha: new Date().toISOString(), rama: rama || null, modelo: usado, modeloRechazado: rechazado, sesion: res.sesion, respaldo, archivos: changed, ok, segundos: seg, continuaDe: flags.continuar || null },
    pedido,
    respuesta: res.texto || r.stderr,
  });

  const out = [`# Tarea ${id} ${ok ? '✅ terminada' : r.timedOut ? '⏱️ se cortó por tiempo' : '❌ falló'}`, ''];
  out.push(`- Rama: \`${rama || '(sin rama)'}\``);
  out.push(`- Modelo: \`${usado}\` · ${seg} s${res.sesion ? ` · sesión \`${res.sesion}\`` : ''}`);
  if (rechazado) out.push(`- ⚠️ Tu plan de Cursor no incluye \`${rechazado}\`, así que se usó \`auto\`. Para no perder ese intento cada vez: \`/puente:modelo auto\`.`);
  out.push(`- Archivos que tocó Cursor (${changed.length}): ${changed.length ? changed.map((f) => '`' + f + '`').join(', ') : 'ninguno'}`);
  out.push(`- Para deshacer: \`/puente:deshacer ${id}\``, '');
  const despues = G.current(root);
  const stat = despues ? G.diffStat(root, respaldo, despues) : '';
  if (stat) out.push('```', stat, '```', '');
  out.push('## Respuesta de Cursor', '', (res.texto || '').trim() || '(sin texto)');
  if (!ok && r.stderr.trim()) out.push('', '## Error', '```', resumenError(r.stderr), '```');
  if (!ok) out.push(pistaModelo(`${r.stderr}\n${res.texto}`, usado));
  process.stdout.write(out.join('\n') + '\n');
}

function buildDiff(root, from) {
  // Compara `from` contra una foto del estado actual: así entran también los archivos nuevos.
  const ahora = G.current(root);
  if (!ahora) die('No pude leer el estado del repositorio con git.');
  return G.git(root, ['diff', from, ahora]).out.trim();
}

const SCHEMA = `{
  "veredicto": "aprobar" | "revisar",
  "resumen": "una o dos frases",
  "hallazgos": [
    {"severidad": "critica" | "alta" | "media" | "baja", "titulo": "...", "archivo": "ruta", "linea": 0,
     "detalle": "qué está mal y por qué", "confianza": 0.0, "recomendacion": "qué cambiar"}
  ],
  "siguientes_pasos": ["..."]
}`;

async function readOnlyRun(root, prompt, model, timeoutMin) {
  const before = snapshotState(root);
  let r = await runTask({ prompt, model, cwd: root, write: false, mode: 'ask', timeoutMin });
  if (r.code !== 0 && /mode/i.test(r.stderr) && /unknown|invalid|unexpected/i.test(r.stderr)) {
    r = await runTask({ prompt, model, cwd: root, write: false, timeoutMin }); // CLI sin --mode: sin --force no aplica cambios
  }
  const touched = changedBetween(root, before);
  return { r, res: parseResult(r.stdout), touched };
}

function extractJson(text) {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const cand = fence ? fence[1] : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  try {
    return JSON.parse(cand);
  } catch {
    return null;
  }
}

async function cmdRevisar(flags) {
  const root = needRepo();
  const cfg = loadConfig(root);
  const model = resolveModel(flags.model, cfg.modeloRevision || cfg.modelo);
  let from = 'HEAD';
  let label = 'cambios sin commit (contra HEAD)';
  if (flags.tarea && flags.tarea !== true) {
    const rec = loadRecord(root, flags.tarea);
    if (!rec) die(`No encuentro la tarea ${flags.tarea}.`);
    from = rec.meta.respaldo;
    label = `lo que cambió desde la tarea ${flags.tarea}`;
  } else if (flags.base && flags.base !== true) {
    const mb = G.git(root, ['merge-base', flags.base, 'HEAD']);
    if (!mb.ok) die(`No encuentro la rama o ref ${flags.base}.`);
    from = mb.out;
    label = `rama actual contra ${flags.base}`;
  }
  if (!G.git(root, ['rev-parse', '--verify', 'HEAD']).ok && from === 'HEAD') {
    from = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'; // árbol vacío: repo sin commits
  }
  let diff = buildDiff(root, from);
  if (!diff) die(`No hay cambios que revisar (${label}).`, 0);
  const LIM = 150000;
  const cortado = diff.length > LIM;
  if (cortado) diff = diff.slice(0, LIM) + '\n\n[diff recortado por tamaño]';

  const tipo = flags.cuestionar
    ? 'Eres un ingeniero senior escéptico haciendo una revisión ADVERSARIAL. No te limites a buscar errores: cuestiona si el enfoque elegido es el correcto, qué supuestos asume, qué alternativas más simples había y dónde puede fallar en condiciones reales (datos vacíos, errores de red, concurrencia, seguridad, rendimiento).'
    : 'Eres un revisor de código senior. Busca errores reales: bugs, casos borde, seguridad, datos que se pierden, y cosas que no cumplen las reglas de AGENTS.md si existe.';
  const enfoque = flags.enfoque && flags.enfoque !== true ? `\nPon atención especial a: ${flags.enfoque}\n` : '';
  const prompt = `${tipo}
Es una revisión de SOLO LECTURA: no modifiques ningún archivo.
Puedes leer archivos del repositorio para entender el contexto.${enfoque}
Responde ÚNICAMENTE con un JSON válido con esta forma (en español):
${SCHEMA}
Reglas: cada hallazgo debe apoyarse en el código que ves; si no estás seguro, baja la confianza. Si no hay problemas, devuelve "hallazgos": [] y "veredicto": "aprobar".

Alcance: ${label}

DIFF:
${diff}`;

  const { r, res, touched } = await readOnlyRun(root, prompt, model, Number(flags.timeout) || cfg.timeoutMin);
  const out = [`# Revisión ${flags.cuestionar ? 'adversarial ' : ''}de Cursor · \`${model}\``, '', `Alcance: ${label}${cortado ? ' (diff recortado)' : ''}`, ''];
  if (r.code !== 0 || res.error) {
    out.push('❌ Cursor no pudo completar la revisión.', '```', resumenError(r.stderr || res.texto), '```', pistaModelo(`${r.stderr}\n${res.texto}`, model));
    return process.stdout.write(out.join('\n') + '\n');
  }
  const j = extractJson(res.texto);
  if (!j) {
    out.push('⚠️ Cursor no devolvió el formato esperado. Respuesta tal cual:', '', res.texto.trim());
  } else {
    const ord = { critica: 0, alta: 1, media: 2, baja: 3 };
    const hs = (j.hallazgos || []).sort((a, b) => (ord[a.severidad] ?? 9) - (ord[b.severidad] ?? 9));
    out.push(`**Veredicto:** ${j.veredicto === 'aprobar' ? '✅ aprobar' : '⚠️ requiere atención'}`, '', j.resumen || '', '');
    if (!hs.length) out.push('Sin hallazgos.');
    hs.forEach((h, i) => {
      out.push(`### ${i + 1}. [${h.severidad}] ${h.titulo}`);
      out.push(`\`${h.archivo}${h.linea ? ':' + h.linea : ''}\` · confianza ${h.confianza ?? '?'}`);
      out.push('', h.detalle || '', '', `**Recomendación:** ${h.recomendacion || '-'}`, '');
    });
    if (j.siguientes_pasos?.length) out.push('## Siguientes pasos', ...j.siguientes_pasos.map((s) => `- ${s}`));
  }
  if (touched.length) out.push('', `⚠️ La revisión era de solo lectura pero cambiaron estos archivos: ${touched.join(', ')}`);
  process.stdout.write(out.join('\n') + '\n');
}

async function cmdPreguntar(flags, rest) {
  const root = G.repoRoot(process.cwd()) || process.cwd();
  const cfg = loadConfig(G.repoRoot(process.cwd()));
  const model = resolveModel(flags.model, cfg.modeloRevision || cfg.modelo);
  const q = readPrompt(flags, rest);
  const prompt = `Responde en español. Es una consulta de SOLO LECTURA: no modifiques archivos.\n\n${q}`;
  const { r, res, touched } = await readOnlyRun(root, prompt, model, Number(flags.timeout) || cfg.timeoutMin);
  const out = [`# Respuesta de Cursor · \`${model}\``, ''];
  out.push(r.code === 0 ? res.texto.trim() : `❌ ${resumenError(r.stderr || res.texto)}${pistaModelo(`${r.stderr}\n${res.texto}`, model)}`);
  if (touched.length) out.push('', `⚠️ Cambiaron archivos durante una consulta de solo lectura: ${touched.join(', ')}`);
  process.stdout.write(out.join('\n') + '\n');
}

function cmdCuenta() {
  const root = needRepo();
  const out = ['# Cuenta de GitHub de este repo', ''];
  const remotes = G.git(root, ['remote', '-v']).out.split('\n').filter((l) => l.endsWith('(push)'));
  if (!remotes.length) out.push('- Remote: (ninguno)');
  for (const l of remotes) out.push(`- Remote: \`${l.replace(' (push)', '')}\``);
  const local = (k) => G.git(root, ['config', '--local', k]).out;
  const eff = (k) => G.git(root, ['config', k]).out;
  out.push(`- user.name: \`${eff('user.name') || '(vacío)'}\`${local('user.name') ? ' (local del repo)' : ' (global)'}`);
  out.push(`- user.email: \`${eff('user.email') || '(vacío)'}\`${local('user.email') ? ' (local del repo)' : ' (global)'}`);
  const sshCmd = eff('core.sshCommand');
  if (sshCmd) out.push(`- core.sshCommand: \`${sshCmd}\``);

  const url = remotes[0]?.split(/\s+/)[1] || '';
  const sshHost = url.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/]/)?.[1];
  const httpsUser = url.match(/^https:\/\/([^@/]+)@github\.com/)?.[1];
  const owner = url.match(/github\.com[:/]([^/]+)\//)?.[1] || url.match(/[:/]([^/:]+)\/[^/]+?(?:\.git)?$/)?.[1];
  if (owner) out.push(`- Dueño del repo en la URL: \`${owner}\``);
  if (httpsUser) out.push(`- Usuario en la URL HTTPS: \`${httpsUser}\``);
  if (sshHost) {
    const args = ['-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', '-o', 'StrictHostKeyChecking=accept-new', `git@${sshHost}`];
    const s = spawnSync('ssh', args, { encoding: 'utf8', timeout: 15000, windowsHide: true });
    const msg = `${s.stdout || ''}${s.stderr || ''}`.trim();
    const who = msg.match(/Hi ([^!]+)!/)?.[1];
    out.push(`- Llave SSH para \`${sshHost}\`: ${who ? `autentica como **${who}**` : `no pude confirmar (${msg.split('\n')[0] || 'sin respuesta'})`}`);
    if (who && owner && who.toLowerCase() !== owner.toLowerCase()) {
      out.push('', `⚠️ La llave entra como **${who}** pero el repo es de **${owner}**. Si ${owner} es una organización a la que ${who} tiene acceso, está bien; si no, el push va a fallar o saldrá con la cuenta equivocada.`);
    }
  }
  process.stdout.write(out.join('\n') + '\n');
}

function cmdHistorial(rest) {
  const root = needRepo();
  const n = Number(rest[0]) || 10;
  const recs = listRecords(root).slice(0, n);
  if (!recs.length) return process.stdout.write('Todavía no hay tareas delegadas en este repo.\n');
  const out = ['| Tarea | Estado | Modelo | Archivos | Pedido |', '|---|---|---|---|---|'];
  for (const { meta, txt } of recs) {
    const pedido = (txt.split('## Pedido')[1] || '').trim().split('\n')[0].slice(0, 70);
    out.push(`| ${meta.id} | ${meta.deshecha ? '↩️ deshecha' : meta.ok ? '✅' : '❌'} | ${meta.modelo} | ${meta.archivos.length} | ${pedido.replace(/\|/g, '/')} |`);
  }
  process.stdout.write(out.join('\n') + '\n');
}

function cmdDeshacer(rest) {
  const root = needRepo();
  const id = rest[0];
  if (!id) die('Indica el id de la tarea. Mira `/puente:historial`.');
  const rec = loadRecord(root, id);
  if (!rec) die(`No encuentro la tarea ${id}.`);
  const { respaldo, archivos } = rec.meta;
  const okList = [];
  const fail = [];
  for (const p of archivos) (G.restorePath(root, respaldo, p) ? okList : fail).push(p);
  rec.meta.deshecha = new Date().toISOString();
  const path = join(root, '.puente', 'tareas', `${id}.md`);
  writeFileSync(path, rec.txt.replace(/^---\n[\s\S]*?\n---/, `---\n${JSON.stringify(rec.meta, null, 2)}\n---`));
  const out = [`# Tarea ${id} deshecha`, '', `Restaurados (${okList.length}): ${okList.map((f) => '`' + f + '`').join(', ') || 'ninguno'}`];
  if (fail.length) out.push(`No pude restaurar: ${fail.join(', ')}`);
  out.push('', `Si cambiaste esos archivos a mano después de la tarea, esos cambios también se revirtieron. El respaldo completo sigue en \`refs/puente/${id}\`.`);
  process.stdout.write(out.join('\n') + '\n');
}

function cmdModelo(rest) {
  const root = needRepo();
  const cfg = loadConfig(root);
  if (!rest[0]) return process.stdout.write(`Modelo por defecto: \`${resolveModel(cfg.modelo)}\`\nModelo para revisiones: \`${resolveModel(cfg.modeloRevision || cfg.modelo)}\`\n`);
  puenteDir(root);
  const key = rest[1] === 'revision' || rest[0] === 'revision' ? 'modeloRevision' : 'modelo';
  const val = rest[0] === 'revision' ? rest[1] : rest[0];
  if (!val) die('Uso: modelo <valor>  ó  modelo revision <valor>');
  const p = join(root, '.puente', 'config.json');
  const cur = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {};
  cur[key] = val;
  writeFileSync(p, JSON.stringify({ ...CONFIG_DEFECTO, ...cur }, null, 2) + '\n');
  process.stdout.write(`Listo: ${key === 'modelo' ? 'modelo por defecto' : 'modelo para revisiones'} = \`${resolveModel(val)}\` (en .puente/config.json)\n`);
}

// ---------- main ----------
const [cmd, ...argv] = process.argv.slice(2);
const { flags, rest } = parseArgs(argv);
const table = {
  setup: () => cmdSetup(flags),
  construir: () => cmdConstruir(flags, rest),
  revisar: () => cmdRevisar(flags),
  preguntar: () => cmdPreguntar(flags, rest),
  cuenta: () => cmdCuenta(),
  historial: () => cmdHistorial(rest),
  deshacer: () => cmdDeshacer(rest),
  modelo: () => cmdModelo(rest),
};
if (!table[cmd]) {
  process.stdout.write(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 11).map((l) => l.replace(/^\/\/ ?/, '')).join('\n') + '\n');
  process.exit(cmd ? 1 : 0);
}
Promise.resolve(table[cmd]()).catch((e) => die(e?.message || String(e)));
