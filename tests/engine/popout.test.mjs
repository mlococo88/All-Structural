// shared/popout.js (OPOP, the output pop-out windows): the pure parts. parse / url / withTab (the window's address), matcher (the keys a
// window follows), overlay + guard (localStorage read only for a pop-out window: writes kept in the window's own layer, nothing stored;
// other storages untouched; the Cloud sync keys read as absent). Browser behaviour: tests/smoke/popout-tools.mjs.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const W = loadShared('popout.js'), P = W.SharedPopout;

test('loads without a page: the pure API only, not active', () => {
  assert.equal(typeof P.parse, 'function'); assert.equal(P.active, false); assert.equal(P.tab, null);
  for (const k of ['open', 'button', 'tabs', 'init']) assert.equal(P[k], undefined, k + ' needs a page');
});

test('parse: the popout key of location.search', () => {
  assert.equal(P.parse('?popout=flex'), 'flex');
  assert.equal(P.parse('?a=1&popout=tab-schem&b=2'), 'tab-schem');
  assert.equal(P.parse('?popout=res_1#x'), 'res_1');
  assert.equal(P.parse(''), null); assert.equal(P.parse(null), null); assert.equal(P.parse('?pop=flex'), null);
  assert.equal(P.parse('?popout='), null);
  assert.equal(P.parse('?popout=a%20b'), null, 'only [A-Za-z0-9_-]');
  assert.equal(P.parse('?popout=%3Cscript%3E'), null);
  assert.equal(P.parse('?popout=' + 'x'.repeat(61)), null, 'at most 60 characters');
  assert.equal(P.parse('?popout=%E0%A4%A'), null, 'a bad escape');
});

test('url / withTab: the pop-out address, ?query and #hash dropped; a tab switch keeps the rest', () => {
  assert.equal(P.url('file:///C:/tools/Spread%20Footing.html', 'tab-schem'), 'file:///C:/tools/Spread%20Footing.html?popout=tab-schem');
  assert.equal(P.url('file:///x/a.html?b=1#dev', 'sum'), 'file:///x/a.html?popout=sum');
  assert.equal(P.withTab('file:///x/a.html?popout=sum', 'flex'), 'file:///x/a.html?popout=flex');
  assert.equal(P.withTab('file:///x/a.html?q=1&popout=sum&r=2#h', 'flex'), 'file:///x/a.html?q=1&popout=flex&r=2#h');
  assert.equal(P.withTab('file:///x/a.html', 'flex'), 'file:///x/a.html?popout=flex');
  assert.equal(P.parse(new URL(P.url('file:///x/a.html', 'res')).search), 'res', 'round trip');
});

test('matcher: keys, RegExps, functions; a clear() (null key) always matches', () => {
  const m = P.matcher(['sfd_auto', /^rw\./, k => k.endsWith('.v9')]);
  assert.equal(m('sfd_auto'), true); assert.equal(m('sfd_auto2'), false); assert.equal(m('rw.x'), true); assert.equal(m('a.v9'), true);
  assert.equal(m('other'), false); assert.equal(m(null), true);
  assert.equal(P.matcher()('x'), false); assert.equal(P.matcher('k')('k'), true);
});

function storage(init) {   // a Storage-like object with its methods on a prototype, as the browser's
  class S { constructor(o) { this.m = new Map(Object.entries(o || {})); } }
  S.prototype.getItem = function (k) { return this.m.has(String(k)) ? this.m.get(String(k)) : null; };
  S.prototype.setItem = function (k, v) { this.m.set(String(k), String(v)); };
  S.prototype.removeItem = function (k) { this.m.delete(String(k)); };
  S.prototype.clear = function () { this.m.clear(); };
  S.prototype.key = function (i) { return [...this.m.keys()][i] ?? null; };
  Object.defineProperty(S.prototype, 'length', { get() { return this.m.size; } });
  return { S, ls: new S(init), ss: new S({ s: '1' }) };
}

test('overlay + guard: a pop-out window writes nothing; it reads its own writes, then the real storage', () => {
  const { S, ls, ss } = storage({ tool_auto: '{"b":10}', ui: 'a', 'bridgeSuite.v1.githubSync': '{"token":"x"}', 'bridgeSuite.v1.githubSync.live': '{}', 'bridgeSuite.v1.githubSyncX': 'k' });
  const before = JSON.stringify([...ls.m]);
  const g = S.prototype.getItem;
  const ov = P.overlay({ getItem: k => g.call(ls, k), key: i => ls.key(i), get length() { return ls.length; } }, { hide: [/^bridgeSuite\.v1\.githubSync(\.|$)/] });
  P.guard(S.prototype, ls, ov);
  assert.equal(ls.getItem('tool_auto'), '{"b":10}');
  assert.equal(ls.getItem('bridgeSuite.v1.githubSync'), null, 'Cloud sync settings read as absent');
  assert.equal(ls.getItem('bridgeSuite.v1.githubSync.live'), null);
  assert.equal(ls.getItem('bridgeSuite.v1.githubSyncX'), 'k', 'only that key and its sub-keys');
  ls.setItem('ui', 'b'); ls.setItem('new', 1); ls.removeItem('tool_auto');
  assert.equal(ls.getItem('ui'), 'b'); assert.equal(ls.getItem('new'), '1'); assert.equal(ls.getItem('tool_auto'), null);
  assert.equal(JSON.stringify([...ls.m]), before, 'the real storage is unchanged');
  assert.deepEqual([...ov.written()].sort(), ['new', 'tool_auto', 'ui']);
  ls.clear(); assert.equal(ls.getItem('ui'), null); assert.equal(ls.getItem('bridgeSuite.v1.githubSyncX'), null);
  assert.equal(JSON.stringify([...ls.m]), before, 'clear() stored nothing either');
  ov.forget(null);   // the main window changed something: the layer is dropped, the real values are seen again
  ls.m.set('tool_auto', '{"b":12}');   // a write by the main window (the real storage)
  assert.equal(ls.getItem('tool_auto'), '{"b":12}'); assert.equal(ls.getItem('ui'), 'a');
  ls.setItem('ui', 'c'); ov.forget('ui'); assert.equal(ls.getItem('ui'), 'a', 'forget(one key)');
  ss.setItem('t', '2'); assert.equal(ss.m.get('t'), '2', 'another storage (sessionStorage) is not guarded');
  ss.removeItem('s'); assert.equal(ss.m.has('s'), false);
});
