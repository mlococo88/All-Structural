// loads-hook.mjs: preloaded by record-test-loads.mjs (node --import ./tests/engine/loads-hook.mjs tests/engine/run.mjs <one file>).
// Records every repository file and folder the test process reads through node:fs (readFileSync, readFile, existsSync, statSync,
// readdirSync, ...) and writes them, repo-relative, to the file named by LOADS_OUT when the process exits. Test files only, never the app.
import fs from 'node:fs';
import path from 'node:path';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = process.env.LOADS_OUT;
const files = new Set(), dirs = new Set();
const rel = p => { try { const s = typeof p === 'string' ? p : p instanceof URL ? fileURLToPath(p) : Buffer.isBuffer(p) ? p.toString() : null; if (!s) return null;
  const r = path.relative(ROOT, path.resolve(s)) || '.'; return !r.startsWith('..') && !path.isAbsolute(r) ? r.split(path.sep).join('/') : null; } catch (e) { return null; } };
const wrap = (name, set) => { const f = fs[name]; if (typeof f !== 'function') return; fs[name] = function (p, ...a) { const r = rel(p); if (r != null) set.add(r); return f.call(this, p, ...a); }; };
['readFileSync', 'readFile', 'existsSync', 'statSync', 'lstatSync', 'openSync', 'createReadStream', 'accessSync'].forEach(n => wrap(n, files));
['readdirSync', 'readdir', 'opendirSync'].forEach(n => wrap(n, dirs));
if (fs.promises) { const f = fs.promises.readFile; fs.promises.readFile = function (p, ...a) { const r = rel(p); if (r != null) files.add(r); return f.call(this, p, ...a); };
  const d = fs.promises.readdir; fs.promises.readdir = function (p, ...a) { const r = rel(p); if (r != null) dirs.add(r); return d.call(this, p, ...a); }; }
syncBuiltinESMExports();
process.on('exit', () => { if (OUT) fs.writeFileSync(OUT, JSON.stringify({ files: [...files].sort(), dirs: [...dirs].sort() })); });
