// "Suspension Bridge Deflection Theory.html": the tool's calculation engine (the inline script between /* SUS-ENGINE-BEGIN */ and
// /* SUS-ENGINE-END */) run in a Node vm, for tests/engine/sus-*.test.mjs. Nothing of the page's UI is loaded.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './harness.mjs';

export const SUS_FILE = path.join(ROOT, 'Suspension Bridge Deflection Theory.html');

export function susEngine(file = SUS_FILE) {
  const html = fs.readFileSync(file, 'utf8');
  const a = html.indexOf('/* SUS-ENGINE-BEGIN */'), b = html.indexOf('/* SUS-ENGINE-END */');
  if (a < 0 || b < a) throw new Error('SUS-ENGINE markers not found');
  const src = html.slice(a, b).replace(/^(const|let) /gm, 'var ');
  const ctx = { console, Math, JSON, Object, Array, Number, String, Set, Map, isFinite, Error };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: path.basename(file) });
  return ctx;
}
