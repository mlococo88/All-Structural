/* shared/github-sync.js — copy the tools' saved projects to a PRIVATE GitHub repository (window.SharedGitHubSync). Classic script,
   no library. Added 2026-11-05 (engineer request: see the same projects on every device; GitHub chosen over Firebase).
   Setup for the engineer: docs/github-sync-setup.md.

   What it does
   - The browser's saved-project list stays the working copy. A tool works offline and with sync off exactly as before: with no
     settings saved, this file makes no request and writes nothing.
   - With sync on, each named project of the tool's list (shared/projects.js mapStore, the tool's OWN key and format, unchanged)
     is written to  projects/<tool>/<safe name>.json  in the repository, in the tool's JSON export format (importable by hand).
     Autosave is not synced.
   - Changes are found by reading the tool's list every few seconds (any save path of the tool counts: its own Save button, the
     dialog's Rename / Duplicate, a cloud download) and uploaded in the background; offline or refused uploads wait in a queue.
   - Never overwrites silently: an upload goes with the file's last known sha. When the file changed on GitHub since this browser
     last synced it (or GitHub answers 409 / 422), both are kept: ours is saved as "<name> (conflict <device> <date>)" in this
     browser and on GitHub, and the user is told.
   - Never deletes on GitHub implicitly: deleting a project in the dialog asks whether to delete the GitHub copy too, and
     GitHub-only projects have their own "Delete from GitHub" button (with a confirm).

   Storage (CLAUDE.md §5: new keys only; no tool key or format is touched)
     bridgeSuite.v1.githubSync              { owner, repo, branch, token, device }   one setup for every tool of this browser
     bridgeSuite.v1.githubSync.tool.<tool>  { v:1, base:{name:{c,l}}, seen:{name:l}, queue:[name], asked, conflicts:{name:{...}}, lock,
                                              hold:{name:true} }
       c = git blob sha of the file on GitHub, l = git blob sha of this browser's file text, at the last sync.
       hold (STDS, 2026-11-05): projects saved with "This browser only" (Save as): not uploaded until the user presses Upload.
       Written only while sync is set up (no key appears while sync is off).
     TOKX (2026-11-15; token expiry warning): bridgeSuite.v1.githubSync.tokenExpiry { v:1, date:'YYYY-MM-DD', src:'entered'|'github',
       refusedAt:ms, snooze:'YYYY-MM-DD' } (see "token expiry" below). Written only while sync is set up or when the date is entered.
     LIVE (2026-11-08; auto-save, the open project's GitHub check and presence): bridgeSuite.v1.githubSync.live,
       bridgeSuite.v1.githubSync.deviceId, bridgeSuite.v1.githubSync.presence.<tool> (see "live" below); and on GitHub, beside the
       project files, projects/<tool>/.presence/<safe name>.<device id>.json heartbeats (a sub-folder: never listed as a project).

   Security: the token is sent only in the Authorization header of requests to https://api.github.com (the only host this file
   calls), never in a URL, never logged, never shown (mask()), never part of a project file. It IS stored in this browser's
   storage (said in the dialog).

   API (Node-testable without a DOM: settings, mask, safeName, nameOf, gitSha, b64, client, engine)
     settings(storage) / saveSettings(storage, s) / forgetToken(storage) / configured(s)
     client(settings, fetch) -> { repo(), branch(), tree(dir), list(dir), meta(path), raw(path), put(path, text, sha, message), del(path, sha, message) }
     engine({ tool, label, store, storage, fetch, toFile, fromFile, space, now, device, onNotice }) -> see below
     LIVE: live(storage) / saveLive(storage, { autoSave, watch }) / deviceId(storage, create); pure decisions autoSaveDue, pollDue, beatDue,
       presenceFresh; engine poll(name), changeInfo(name, sha), loadCloud(name), undoLoad(undo), others(name), beat(name), leave(name)
     attach(ctx) -> the hooks shared/projects-ui.js libraryDialog calls when ctx.cloud = { tool, label, toFile?, fromFile?, space?, store? }
       ctx.cloud.store (STDS-B, 2026-11-06; optional): the list the sync works on instead of ctx.store, for a dialog that shows more rows
       than the sync has names (an id-keyed list with duplicate names: the dialog lists every item, the sync the newest of each name).
       After a rename / delete in the dialog the GitHub copy of the old name is offered for deletion only when that list no longer has
       the name (another item still carries it: nothing to delete). With a mapStore the name is always gone, so nothing changes. */
(function () {
  'use strict';
  const API = 'https://api.github.com';
  const KEY = 'bridgeSuite.v1.githubSync';
  const DIR = 'projects';
  const NAME_RX = /^[A-Za-z0-9_.-]{1,100}$/, TOOL_RX = /^[a-z0-9][a-z0-9-]{0,60}$/, TOKEN_RX = /^[A-Za-z0-9_]{10,255}$/;

  /* ---------------- settings ---------------- */
  function readJSON(storage, k) { try { const t = storage && storage.getItem(k); if (!t) return null; const v = JSON.parse(t); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
  function writeJSON(storage, k, v) { try { storage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function settings(storage) {
    const s = readJSON(storage, KEY) || {};
    return { owner: String(s.owner || ''), repo: String(s.repo || ''), branch: String(s.branch || 'main'), token: String(s.token || ''), device: String(s.device || '') };
  }
  const configured = s => !!(s && s.owner && s.repo && s.token);
  function validBranch(b) { return /^[A-Za-z0-9._\/-]{1,200}$/.test(b) && !/\.\.|\/\/|^\/|\/$|\.lock$|^-/.test(b); }
  /* saveSettings(storage, { owner, repo, branch, token, device }): token '' keeps the saved token. Returns { ok, message } */
  function saveSettings(storage, s) {
    const old = settings(storage);
    const n = { owner: String(s.owner || '').trim(), repo: String(s.repo || '').trim(), branch: String(s.branch || '').trim() || 'main',
      token: String(s.token || '').trim() || old.token, device: String(s.device || '').trim().slice(0, 40) };
    if (!NAME_RX.test(n.owner)) return { ok: false, message: 'Enter the GitHub account name (letters, digits, - _ .).' };
    if (!NAME_RX.test(n.repo)) return { ok: false, message: 'Enter the repository name (letters, digits, - _ .).' };
    if (!validBranch(n.branch)) return { ok: false, message: 'The branch name is not valid.' };
    if (n.token && !TOKEN_RX.test(n.token)) return { ok: false, message: 'That does not look like a GitHub token (it should start with github_pat_ and have no spaces).' };
    if (!writeJSON(storage, KEY, n)) return { ok: false, message: 'Browser storage refused the write (full, or blocked).' };
    return { ok: true };
  }
  function forgetToken(storage) { const s = settings(storage); s.token = ''; return writeJSON(storage, KEY, s); }
  /* mask(token): never the token itself; the last 4 characters only */
  function mask(t) { t = String(t || ''); return t ? (t.startsWith('github_pat_') ? 'github_pat_' : '') + '••••••••' + t.slice(-4) : ''; }

  /* ---------------- live: auto-save, watch, presence (LIVE, 2026-11-08) ----------------
     New keys only (CLAUDE.md §5), none written while sync is off:
       bridgeSuite.v1.githubSync.live      { v:1, autoSave:bool, watch:bool }   the two Cloud sync dialog boxes; absent = both on
       bridgeSuite.v1.githubSync.deviceId  12 random [a-z0-9]: this browser profile (made on its first heartbeat; two browsers with the
                                           same device name stay apart)
       bridgeSuite.v1.githubSync.presence.<tool>  { v:1, files: { "<presence path>": { sha, at, since, tabs: { <tab>: ms } } } }
                                           this browser's own heartbeat files (so two tabs of one tool write one file, once a minute)
     Times (LIVE): every 30 s auto-save at most, after 5 s without a change; poll 30 s; heartbeat 60 s; a heartbeat is stale after
     150 s; no heartbeat after 10 min without input on the page. */
  const LIVE_KEY = KEY + '.live', DEV_KEY = KEY + '.deviceId', ID_RX = /^[a-z0-9]{8,32}$/;
  const LIVE = { every: 30000, quiet: 5000, poll: 30000, beat: 60000, stale: 150000, idle: 600000 };
  function live(storage) { const v = readJSON(storage, LIVE_KEY) || {}; return { autoSave: v.autoSave !== false, watch: v.watch !== false }; }
  function saveLive(storage, x) {
    const c = live(storage), n = { v: 1, autoSave: x && x.autoSave != null ? !!x.autoSave : c.autoSave, watch: x && x.watch != null ? !!x.watch : c.watch };
    return writeJSON(storage, LIVE_KEY, n);
  }
  function randomId() {
    let s = '';
    try { const a = new Uint8Array(12); (window.crypto || self.crypto).getRandomValues(a); a.forEach(x => { s += (x % 36).toString(36); }); } catch (e) { s = ''; }
    while (s.length < 12) s += Math.floor(Math.random() * 36).toString(36);
    return s.slice(0, 12);
  }
  /* deviceId(storage, create): this browser's id ('' when there is none and create is false, or storage refuses) */
  function deviceId(storage, create) {
    let id = null; try { id = storage ? storage.getItem(DEV_KEY) : null; } catch (e) { return ''; }
    if (id && ID_RX.test(id)) return id;
    if (!create) return '';
    id = randomId(); try { storage.setItem(DEV_KEY, id); } catch (e) { return ''; }
    return id;
  }
  /* autoSaveDue(x): should the open project be saved into its named project now? Pure (Node-tested).
     x = { configured, on (live().autoSave), name (the open project), inList (it is in the saved list), dirty (the inputs on screen differ
           from the saved copy), edited (the inputs changed on this page since it was opened / saved), snap (text of the inputs now),
           lastSnap (the text the last auto-save wrote), changedAt (ms: the inputs last changed), lastAt (ms: the last save, auto-save or
           open), now, every (default 30 s), quiet (default 5 s) }
     -> { due, why }  why: off | disabled | unnamed | clean | not-edited | same | typing | wait | due */
  function autoSaveDue(x) {
    const every = x.every == null ? LIVE.every : x.every, quiet = x.quiet == null ? LIVE.quiet : x.quiet, r = why => ({ due: why === 'due', why });
    if (!x.configured) return r('off');
    if (!x.on) return r('disabled');
    if (!x.name || !x.inList) return r('unnamed');
    if (!x.dirty) return r('clean');
    if (!x.edited) return r('not-edited');
    if (x.snap != null && x.snap === x.lastSnap) return r('same');
    if (x.now - (x.changedAt || 0) < quiet) return r('typing');
    if (x.now - (x.lastAt || 0) < every) return r('wait');
    return r('due');
  }
  /* pollDue(x) / beatDue(x): is it time to check GitHub for the open project / write this device's heartbeat? Pure.
     x = { configured, on (live().watch), name, inList, hidden (the tab is not visible), now, lastAt (the last check / write),
           every (default 30 s / 60 s), activeAt (beatDue: the last input on the page), idle (default 10 min) } -> { due, why } */
  function pollDue(x) {
    const every = x.every == null ? LIVE.poll : x.every, r = why => ({ due: why === 'due', why });
    if (!x.configured) return r('off'); if (!x.on) return r('disabled'); if (!x.name || !x.inList) return r('unnamed');
    if (x.hidden) return r('hidden'); if (x.now - (x.lastAt || 0) < every) return r('wait');
    return r('due');
  }
  function beatDue(x) {
    const every = x.every == null ? LIVE.beat : x.every, idle = x.idle == null ? LIVE.idle : x.idle, r = why => ({ due: why === 'due', why });
    if (!x.configured) return r('off'); if (!x.on) return r('disabled'); if (!x.name || !x.inList) return r('unnamed');
    if (x.hidden) return r('hidden'); if (x.activeAt != null && x.now - x.activeAt > idle) return r('idle');
    if (x.now - (x.lastAt || 0) < every) return r('wait');
    return r('due');
  }
  /* presenceFresh(p, now, stale): is another device's heartbeat fresh? p = { at (ms, the time written in the file, by that device's
     clock), seenAt (ms, this page's clock: when the file's current sha was first seen here), changed (this page saw the sha change) }.
     Fresh = the current sha was first seen less than `stale` ago, and either this page saw it change (the device is alive, whatever its
     clock says) or its own time is less than `stale` old. A device whose clock is off therefore still goes stale once it stops writing. */
  function presenceFresh(p, now, stale) {
    stale = stale == null ? LIVE.stale : stale;
    if (!p || p.seenAt == null || now - p.seenAt > stale) return false;
    return !!p.changed || (p.at != null && now - p.at < stale);
  }

  /* ---------------- token expiry (TOKX, 2026-11-15) ----------------
     A fine-grained token has an expiry date; once it passes GitHub refuses every request (401) and saves only wait in this browser.
     The date comes from the Cloud sync dialog ("Token expires on", entered when the token is pasted) or, when the browser is allowed
     to read it, from GitHub's GitHub-Authentication-Token-Expiration response header (src 'github'; an entered date is kept).
     A 401 from GitHub records refusedAt; any later successful request clears it. tokenNotice(x) is the pure decision (Node-tested);
     tokenBanner(storage) draws one banner at the top of the page with the steps to make and paste a new token. New key only:
       bridgeSuite.v1.githubSync.tokenExpiry  { v:1, date, src, refusedAt, snooze }   snooze: 'Remind me tomorrow' (date, ET). */
  const EXP_KEY = KEY + '.tokenExpiry', DATE_RX = /^\d{4}-\d{2}-\d{2}$/, WARN_DAYS = 14;
  function tokenExpiry(storage) {
    const v = readJSON(storage, EXP_KEY) || {};
    return { date: DATE_RX.test(v.date || '') ? v.date : '', src: v.src === 'github' ? 'github' : (v.date ? 'entered' : ''), refusedAt: +v.refusedAt || 0, snooze: DATE_RX.test(v.snooze || '') ? v.snooze : '' };
  }
  /* saveTokenExpiry(storage, { date?, src?, refusedAt?, snooze? }): merges into the key; '' / 0 clear a field. Returns true when written. */
  function saveTokenExpiry(storage, x) {
    const c = tokenExpiry(storage), n = { v: 1 };
    const date = x.date !== undefined ? String(x.date || '') : c.date; if (date && !DATE_RX.test(date)) return false;
    if (date) { n.date = date; n.src = x.src || (x.date !== undefined ? 'entered' : c.src) || 'entered'; }
    const ra = x.refusedAt !== undefined ? +x.refusedAt || 0 : c.refusedAt; if (ra) n.refusedAt = ra;
    const sn = x.snooze !== undefined ? String(x.snooze || '') : c.snooze; if (sn) n.snooze = sn;
    if (JSON.stringify(n) === JSON.stringify(Object.assign({ v: 1 }, c.date ? { date: c.date, src: c.src } : {}, c.refusedAt ? { refusedAt: c.refusedAt } : {}, c.snooze ? { snooze: c.snooze } : {}))) return true;
    return writeJSON(storage, EXP_KEY, n);
  }
  /* parseExpiryHeader('2027-02-01 00:00:00 UTC' | '2027-02-01 12:00:00 -0500') -> '2027-02-01' (the date part), '' when not a date */
  function parseExpiryHeader(h) { const m = String(h || '').match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : ''; }
  /* noteExpiry(storage, header): keep GitHub's date unless the engineer entered one (an entered date wins) */
  function noteExpiry(storage, h) { const d = parseExpiryHeader(h); if (!d) return; const c = tokenExpiry(storage); if (c.src === 'entered' && c.date) return; if (c.date !== d) saveTokenExpiry(storage, { date: d, src: 'github' }); }
  function ymd(t) {   // the US Eastern date of time t, 'YYYY-MM-DD'
    try { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t)).forEach(q => { p[q.type] = q.value; }); return `${p.year}-${p.month}-${p.day}`; }
    catch (e) { return new Date(t).toISOString().slice(0, 10); }
  }
  /* tokenNotice(x) -> { level, days, date }. Pure. x = { configured, date, refusedAt, snooze, now, warn (default 14 days) }
     level: none (sync off) | refused (GitHub answered 401 since the last success) | expired (the date has passed) | soon (within warn
     days, and not snoozed today) | snoozed | unknown (no date known) | ok. days: whole days left (0 = expires today), null when no date. */
  function tokenNotice(x) {
    const warn = x.warn == null ? WARN_DAYS : x.warn, today = ymd(x.now);
    const days = DATE_RX.test(x.date || '') ? Math.round((Date.parse(x.date + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 86400000) : null;
    const r = level => ({ level, days, date: x.date || '' });
    if (!x.configured) return r('none');
    if (x.refusedAt) return r('refused');
    if (days == null) return r('unknown');
    if (days < 0) return r('expired');
    if (days <= warn) return x.snooze === today ? r('snoozed') : r('soon');
    return r('ok');
  }

  /* ---------------- names and files ---------------- */
  const SAFE = /[A-Za-z0-9 _\-.(),+&'!~=@]/;
  function utf8(s) {   // string -> array of byte values
    const out = []; s = String(s);
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { const d = s.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } }
      if (c < 0x80) out.push(c); else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
  }
  function fromUtf8(b) {
    let s = '';
    for (let i = 0; i < b.length;) {
      const x = b[i++]; let c;
      if (x < 0x80) c = x; else if (x < 0xe0) c = (x & 31) << 6 | b[i++] & 63;
      else if (x < 0xf0) { c = (x & 15) << 12 | (b[i++] & 63) << 6; c |= b[i++] & 63; }
      else { c = (x & 7) << 18 | (b[i++] & 63) << 12; c |= (b[i++] & 63) << 6; c |= b[i++] & 63; }
      if (c > 0xffff) { c -= 0x10000; s += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 1023)); } else s += String.fromCharCode(c);
    }
    return s;
  }
  /* safeName(project name) -> file stem: letters, digits and  _-.(),+&'!~=@ and inner spaces kept; anything else as %XX (UTF-8),
     so nameOf() gives the project name back exactly. A leading / trailing space or dot is encoded too. */
  function safeName(name) {
    const s = String(name); let out = '';
    for (let i = 0; i < s.length; i++) {
      let ch = s[i]; const cc = s.charCodeAt(i);
      if (cc >= 0xd800 && cc <= 0xdbff && i + 1 < s.length) { ch += s[i + 1]; i++; }
      const edge = (i === 0 || i === s.length - 1) && (ch === ' ' || ch === '.');
      out += ch.length === 1 && SAFE.test(ch) && !edge ? ch : utf8(ch).map(b => '%' + (b < 16 ? '0' : '') + b.toString(16).toUpperCase()).join('');
    }
    return out;
  }
  function nameOf(file) {   // 'Footing%2FA.json' -> 'Footing/A'; null when not one of ours
    if (!/\.json$/.test(file)) return null;
    try { const n = decodeURIComponent(file.slice(0, -5)); return n && safeName(n) === file.slice(0, -5) ? n : null; } catch (e) { return null; }
  }

  /* gitSha(text): the git blob sha-1 of the UTF-8 text (what GitHub reports as a file's sha), so a file can be compared without
     downloading it. Plain SHA-1 (FIPS 180-4) on bytes. */
  function sha1(bytes) {
    const l = bytes.length, words = [], H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
    for (let i = 0; i < l; i++) words[i >> 2] |= bytes[i] << (24 - (i & 3) * 8);
    words[l >> 2] |= 0x80 << (24 - (l & 3) * 8);
    const n = ((l + 8 >> 6) + 1) * 16; for (let i = 0; i < n; i++) words[i] = words[i] | 0;
    words[n - 1] = (l * 8) >>> 0; words[n - 2] = Math.floor(l / 0x20000000);
    const w = new Array(80); const rot = (x, k) => x << k | x >>> (32 - k);
    for (let i = 0; i < n; i += 16) {
      let [a, b, c, d, e] = H;
      for (let t = 0; t < 80; t++) {
        w[t] = t < 16 ? words[i + t] : rot(w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16], 1);
        const f = t < 20 ? (b & c | ~b & d) + 0x5a827999 : t < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : t < 60 ? (b & c | b & d | c & d) + 0x8f1bbcdc : (b ^ c ^ d) + 0xca62c1d6;
        const tmp = (rot(a, 5) + f + e + w[t]) | 0; e = d; d = c; c = rot(b, 30); b = a; a = tmp;
      }
      H[0] = H[0] + a | 0; H[1] = H[1] + b | 0; H[2] = H[2] + c | 0; H[3] = H[3] + d | 0; H[4] = H[4] + e | 0;
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  function gitSha(text) { const b = utf8(text); return sha1(utf8('blob ' + b.length + '\0').concat(b)); }
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(text) {
    const b = utf8(text); let s = '';
    for (let i = 0; i < b.length; i += 3) {
      const x = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0);
      s += B64[x >> 18 & 63] + B64[x >> 12 & 63] + (i + 1 < b.length ? B64[x >> 6 & 63] : '=') + (i + 2 < b.length ? B64[x & 63] : '=');
    }
    return s;
  }
  function unb64(s) {
    s = String(s).replace(/[^A-Za-z0-9+/]/g, ''); const b = [];
    for (let i = 0; i < s.length; i += 4) {
      const x = B64.indexOf(s[i]) << 18 | B64.indexOf(s[i + 1]) << 12 | (i + 2 < s.length ? B64.indexOf(s[i + 2]) : 0) << 6 | (i + 3 < s.length ? B64.indexOf(s[i + 3]) : 0);
      b.push(x >> 16 & 255); if (i + 2 < s.length) b.push(x >> 8 & 255); if (i + 3 < s.length) b.push(x & 255);
    }
    return fromUtf8(b);
  }

  /* ---------------- REST client (api.github.com only) ---------------- */
  /* Every failure is { ok:false, status, kind, message, retryAt? }; kind: offline | auth | notfound | conflict | rate | invalid | http.
     Messages never contain the token. */
  function client(s, fetchFn, hooks) {
    const enc = p => p.split('/').map(encodeURIComponent).join('/');
    const base = `${API}/repos/${encodeURIComponent(s.owner)}/${encodeURIComponent(s.repo)}`;
    const ref = `ref=${encodeURIComponent(s.branch || 'main')}`;
    function headers(accept, json) {
      const h = { Accept: accept || 'application/vnd.github+json', Authorization: 'Bearer ' + s.token, 'X-GitHub-Api-Version': '2022-11-28' };
      if (json) h['Content-Type'] = 'application/json'; return h;
    }
    async function call(method, url, o) {
      o = o || {};
      if (url.indexOf(API + '/') !== 0) return { ok: false, kind: 'invalid', status: 0, message: 'Refused: not a GitHub API address.' };
      let r;
      try {
        r = await fetchFn(url, { method, headers: headers(o.accept, !!o.body), body: o.body ? JSON.stringify(o.body) : undefined,
          cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', mode: 'cors', keepalive: !!o.keepalive });   // keepalive (LIVE): the presence delete sent while the page closes
      } catch (e) { return { ok: false, kind: 'offline', status: 0, message: 'GitHub could not be reached (offline, or blocked by the network). Changes wait here and are sent later.' }; }
      const hd = k => { try { return r.headers && r.headers.get ? r.headers.get(k) : null; } catch (e) { return null; } };
      if (hooks && hooks.expiry) { const xh = hd('github-authentication-token-expiration'); if (xh) try { hooks.expiry(xh); } catch (e) { /* storage refused */ } }   // TOKX
      if (hooks && hooks.status) try { hooks.status(r.status); } catch (e) { /* storage refused */ }   // TOKX: 401 = token refused; 2xx = it works again
      if (r.ok) {
        if (o.raw) return { ok: true, status: r.status, text: await r.text() };
        let j = null; try { j = await r.json(); } catch (e) { j = null; }
        return { ok: true, status: r.status, json: j };
      }
      let gm = ''; try { const j = await r.json(); gm = j && j.message ? String(j.message).slice(0, 200) : ''; } catch (e) { /* no body */ }
      const st = r.status, rem = hd('x-ratelimit-remaining'), reset = Number(hd('x-ratelimit-reset')), ra = Number(hd('retry-after'));
      if (st === 429 || (st === 403 && (rem === '0' || ra > 0 || /rate limit/i.test(gm)))) {
        const at = ra > 0 ? Date.now() + ra * 1000 : reset > 0 ? reset * 1000 : Date.now() + 60000;
        return { ok: false, kind: 'rate', status: st, retryAt: at, message: `GitHub rate limit reached; sync resumes after ${etTime(at)}.` };
      }
      if (st === 401) return { ok: false, kind: 'auth', status: st, message: 'GitHub refused the token (expired, revoked or mistyped). Open Cloud sync (GitHub) and paste a new token.' };
      if (st === 403) return { ok: false, kind: 'auth', status: st, message: `GitHub refused the request (403${gm ? ': ' + gm : ''}). Check that the token has Contents: Read and write on this repository.` };
      if (st === 404) return { ok: false, kind: 'notfound', status: st, message: 'Not found on GitHub (the repository or branch does not exist, or the token has no access to it).' };
      if (st === 409) return { ok: false, kind: 'conflict', status: st, message: 'The file changed on GitHub.' };
      if (st === 422) return { ok: false, kind: /sha/i.test(gm) ? 'conflict' : 'invalid', status: st, message: `GitHub did not accept the file (422${gm ? ': ' + gm : ''}).` };
      return { ok: false, kind: 'http', status: st, message: `GitHub answered ${st}${gm ? ': ' + gm : ''}.` };
    }
    return {
      repo: () => call('GET', base),
      branch: () => call('GET', `${base}/branches/${enc(s.branch || 'main')}`),
      /* list(dir) -> { ok, files: [{ name, path, sha }] } directly in dir/; a missing folder is an empty list */
      async list(dir) {
        const t = await this.tree(dir); if (!t.ok) return t;
        const files = []; t.files.forEach((sha, p) => { const n = p.slice(dir.length + 1); if (n.indexOf('/') < 0) files.push({ name: n, path: p, sha }); });
        return { ok: true, files };
      },
      /* tree(dir) -> { ok, files: Map(path -> sha) } of the files under dir/ on the branch: one request (git trees API), and no
         404 for a file that does not exist yet (a browser logs every 404 in the console). */
      async tree(dir) {
        const r = await call('GET', `${base}/git/trees/${enc(s.branch || 'main')}?recursive=1`);
        if (!r.ok) return r;
        const files = new Map(); ((r.json && r.json.tree) || []).forEach(f => { if (f && f.type === 'blob' && f.path.indexOf(dir + '/') === 0) files.set(f.path, f.sha); });
        return { ok: true, files, truncated: !!(r.json && r.json.truncated) };
      },
      /* meta(path) -> { ok, sha } (sha null when the file does not exist) */
      async meta(path) { const d = path.slice(0, path.lastIndexOf('/')); const t = await this.tree(d); if (!t.ok) return t; return { ok: true, sha: t.files.get(path) || null }; },
      raw: path => call('GET', `${base}/contents/${enc(path)}?${ref}`, { raw: true, accept: 'application/vnd.github.raw+json' }),
      async put(path, text, sha, message) {
        const body = { message, content: b64(text), branch: s.branch || 'main' }; if (sha) body.sha = sha;
        const r = await call('PUT', `${base}/contents/${enc(path)}`, { body });
        return r.ok ? { ok: true, sha: r.json && r.json.content && r.json.content.sha } : r;
      },
      del: (path, sha, message, ko) => call('DELETE', `${base}/contents/${enc(path)}`, { body: { message, sha, branch: s.branch || 'main' }, keepalive: !!(ko && ko.keepalive) }),
      /* commits(path) (LIVE, 2026-11-08) -> { ok, json: [ the newest commit that changed path ] } (who changed a file, and when) */
      commits: path => call('GET', `${base}/commits?path=${encodeURIComponent(path)}&sha=${encodeURIComponent(s.branch || 'main')}&per_page=1`)
    };
  }

  function etTime(t) {
    try { const P = window.SharedProjects; if (P && P.etTime) return P.etTime(t); } catch (e) { /* below */ }
    return new Date(t).toISOString();
  }
  function stamp(t) {   // '2026-11-05 1432' (US Eastern), for conflict copy names
    try {
      const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; });
      return `${p.year}-${p.month}-${p.day} ${p.hour}${p.minute}`;
    } catch (e) { return new Date(t).toISOString().slice(0, 16).replace('T', ' ').replace(':', ''); }
  }

  /* ---------------- sync engine (one per tool list) ----------------
     engine(o): o.tool ('spread-footing'), o.label ('Spread Footing'), o.store (SharedProjects.mapStore), o.storage, o.fetch,
       o.toFile(item, name) -> object or text in the tool's export format (default: the stored item), o.fromFile(obj, name) -> the
       state the tool's store.save takes (default: the object; it must be a JSON object), o.space (JSON indent of the file, default 1),
       o.now(), o.device (name used in conflict copies; default from settings), o.onNotice({ kind, text }),
       o.settle (STDS, 2026-11-05: ms a changed project must stay unchanged before the background upload sends it; default 0 = at
       once; Sync now, Upload and Upload all send at once).
     The store may be a mapStore or a listStore (shared/projects.js); store.stamp() (when present) tells whether the list changed.
     Methods: configured(), init(), scan(), flush(), refreshCloud(), rows(), uploadAll(), upload(name), download(name),
       useCloud(name), keepMine(name), deleteCloud(name), hold(name, on), held(name), state(), cloud(), lastError(), pending(), notices,
       and (LIVE, 2026-11-08) poll, changeInfo, loadCloud, undoLoad, presenceOf, others, beat, leave (each documented where it is defined).
     LIVE commit messages: a save is "<label>: save "<name>" (from <device>)" (the device name of the settings, when set), so another
     device can say who changed a file (changeInfo). */
  function engine(o) {
    if (!TOOL_RX.test(o.tool || '')) throw new Error('github-sync: bad tool key');
    const store = o.store, storage = o.storage, now = o.now || (() => Date.now()), space = o.space == null ? 1 : o.space, settle = o.settle || 0;
    const changedAt = {};   // settle: when each queued name last changed (this page only)
    const known = {};       // settle (BSS, 2026-11-06): the file sha this page last saw for each name, so a change another open tab of the
                            // same tool already recorded (seen) still starts this page's settle time (else this page would send it at once)
    const rawList = () => { try { return store.stamp ? store.stamp() : storage.getItem(store.key); } catch (e) { return undefined; } };
    const SKEY = `${KEY}.tool.${o.tool}`, folder = `${DIR}/${o.tool}`, label = o.label || o.tool;
    const toFile = o.toFile || (i => i), fromFile = o.fromFile || (x => x);
    const me = Math.random().toString(36).slice(2);
    let lastRaw, busy = false, cloud = null, cloudErr = null, err = null, nextTry = 0, backoff = 0;
    let lastTree = null, pbusy = false;   // LIVE: { at, files } the last tree this page read (poll() reuses it); pbusy: a heartbeat write
    const notices = [];
    const S = () => settings(storage);
    const pathOf = n => `${folder}/${safeName(n)}.json`;
    // TOKX: every request notes the token's expiry date (when GitHub lets the browser read it) and whether GitHub refused the token
    const tokHooks = { expiry: h => noteExpiry(storage, h),
      status: st => { if (st === 401) { if (!tokenExpiry(storage).refusedAt) { saveTokenExpiry(storage, { refusedAt: now() }); if (typeof tokenBanner === 'function') tokenBanner(storage); } }
                      else if (st >= 200 && st < 300 && tokenExpiry(storage).refusedAt) { saveTokenExpiry(storage, { refusedAt: 0 }); if (typeof tokenBanner === 'function') tokenBanner(storage); } } };
    const devName = () => String(o.device || S().device || '').replace(/[()\r\n]/g, '').trim();
    const saveMsg = n => `${label}: save "${n}"${devName() ? ` (from ${devName()})` : ''}`;   // LIVE: the device, for "Updated on <device>"
    async function treeOf(c, maxAge) {
      if (maxAge && lastTree && now() - lastTree.at < maxAge) return { ok: true, files: lastTree.files, cached: true };
      const t = await c.tree(folder); if (t.ok) lastTree = { at: now(), files: t.files };
      return t;
    }
    const noteSha = (path, sha) => { if (lastTree) { if (sha) lastTree.files.set(path, sha); else lastTree.files.delete(path); } };
    function note(kind, text) { const n = { kind, text, t: now() }; notices.push(n); if (notices.length > 20) notices.shift(); if (o.onNotice) { try { o.onNotice(n); } catch (e) { /* ignore */ } } }
    function st() { const v = readJSON(storage, SKEY); return v && v.v === 1 ? Object.assign({ base: {}, seen: {}, queue: [], conflicts: {} }, v) : null; }
    function mut(fn) { const v = st() || { v: 1, base: {}, seen: {}, queue: [], conflicts: {}, asked: false }; const r = fn(v); writeJSON(storage, SKEY, v); return r; }
    function fileText(name) {
      const it = store.item(name); if (it === undefined) return null;
      const f = toFile(JSON.parse(JSON.stringify(it)), name);
      return typeof f === 'string' ? f : JSON.stringify(f, null, space);
    }
    const localSha = name => { const t = fileText(name); return t == null ? null : gitSha(t); };
    const configured_ = () => configured(S());
    /* init(): the first time this tool runs with sync on in this browser, the projects already in the list are recorded as seen
       (not uploaded: the dialog offers "Upload all" once). Projects saved after that are uploaded. */
    function init() {
      if (!configured_() || st()) return false;
      const seen = {}; store.list().forEach(i => { const l = localSha(i.name); if (l) seen[i.name] = l; });
      writeJSON(storage, SKEY, { v: 1, base: {}, seen, queue: [], conflicts: {}, asked: !Object.keys(seen).length });
      lastRaw = rawList();
      return true;
    }
    /* scan(): queue every project whose file text changed since it was last seen (new, saved, renamed, duplicated). */
    function scan(force) {
      if (!configured_()) return 0;
      init();
      const raw = rawList(); if (raw === undefined) return 0;
      if (raw === lastRaw && !force) return 0;
      lastRaw = raw;
      if (!store.read().ok) return 0;
      const names = store.list().map(i => i.name), shas = {}; names.forEach(n => { shas[n] = localSha(n); });
      return mut(v => {
        let q = 0;
        const hold = v.hold || {};
        if (settle) names.forEach(n => { if (known[n] !== shas[n]) { known[n] = shas[n]; changedAt[n] = now(); } });
        names.forEach(n => { if (v.seen[n] !== shas[n]) { v.seen[n] = shas[n]; changedAt[n] = now(); if (!hold[n] && v.queue.indexOf(n) < 0) { v.queue.push(n); q++; } } });
        Object.keys(v.seen).forEach(n => { if (names.indexOf(n) < 0) delete v.seen[n]; });
        if (v.hold) { Object.keys(v.hold).forEach(n => { if (names.indexOf(n) < 0) delete v.hold[n]; }); if (!Object.keys(v.hold).length) delete v.hold; }
        v.queue = v.queue.filter(n => names.indexOf(n) >= 0);
        return q;
      });
    }
    function lock() {
      const v = st(); if (!v) return false;
      if (v.lock && v.lock.id !== me && v.lock.until > now()) return false;
      mut(x => { x.lock = { id: me, until: now() + 90000 }; }); return true;
    }
    const unlock = () => mut(x => { if (x.lock && x.lock.id === me) delete x.lock; });
    function failed(r) {
      err = r; const s = r.kind === 'offline' ? 30000 : 60000;
      backoff = Math.min(backoff ? backoff * 2 : s, 600000);
      nextTry = r.retryAt || now() + backoff;
    }
    function uniqueName(base) {
      let n = base, i = 2; const inCloud = x => cloud && cloud.has(x);
      while (store.has(n) || inCloud(n)) n = `${base} ${i++}`;
      return n;
    }
    /* keepBoth(name, text): ours becomes "<name> (conflict <device> <date>)" here and on GitHub; nothing is overwritten. */
    async function keepBoth(c, name, text, cloudSha) {
      const dev = (o.device || S().device || 'this device').replace(/[()]/g, '');
      const cn = uniqueName(`${name} (conflict ${dev} ${stamp(now())})`);
      const d = store.duplicate(name, cn);
      if (!d.ok) { note('error', `"${name}" changed on GitHub and here, and the copy could not be kept in this browser (${d.message || d.error}). Nothing was uploaded.`); return d; }
      const l = gitSha(text), ctext = fileText(cn), lc = gitSha(ctext);   // the copy's own file text (a tool's file may carry the name)
      const r = await c.put(pathOf(cn), ctext, null, `${label}: conflict copy "${cn}" (from ${dev})`);
      if (r.ok) noteSha(pathOf(cn), r.sha);
      mut(v => {
        v.seen[cn] = lc; v.queue = v.queue.filter(x => x !== name && (r.ok ? x !== cn : true)); if (!r.ok && v.queue.indexOf(cn) < 0) v.queue.push(cn);
        if (r.ok) v.base[cn] = { c: r.sha, l: lc };
        v.conflicts[name] = { copy: cn, l, c: cloudSha || null, t: now() };
      });
      lastRaw = rawList();
      if (cloud && r.ok) cloud.set(cn, { sha: r.sha, path: pathOf(cn) });
      note('conflict', `"${name}" was changed on GitHub (another device) and in this browser. Both are kept: your version is saved as "${cn}"${r.ok ? ' here and on GitHub' : ' here (its upload is waiting)'}. Open Saved projects to choose which one to keep under "${name}".`);
      return r.ok ? { ok: true, conflict: cn } : r;
    }
    /* flush(): upload the queue, oldest first. Stops at the first connection / token / rate-limit error (kept for later). */
    async function flush(force, all) {   // all (STDS): also the projects still inside the settle time
      if (busy || pbusy || !configured_()) return { ok: true, skipped: true };
      if (!force && now() < nextTry) return { ok: true, waiting: true };
      const v0 = st(); if (!v0 || !v0.queue.length) return { ok: true, done: 0 };
      if (!lock()) return { ok: true, locked: true };
      busy = true; let done = 0;
      try {
        const c = client(S(), o.fetch, tokHooks);
        const t = await treeOf(c, 0); if (!t.ok) { failed(t); return t; }
        const shas = t.files;
        for (const name of st().queue.slice()) {
          const v = st();
          if (!store.has(name)) { mut(x => { x.queue = x.queue.filter(n => n !== name); }); continue; }
          if (v.conflicts[name]) { mut(x => { x.queue = x.queue.filter(n => n !== name); }); continue; }   // resolved in the dialog
          if (v.hold && v.hold[name]) { mut(x => { x.queue = x.queue.filter(n => n !== name); }); continue; }   // "This browser only"
          if (!all && settle && changedAt[name] && now() - changedAt[name] < settle) continue;   // still being edited: later
          const text = fileText(name), l = gitSha(text), b = v.base[name], path = pathOf(name);
          if (safeName(name).length > 200) { err = { kind: 'invalid', message: `"${name}": the name is too long to be a file name on GitHub. Rename it to sync it.` }; mut(x => { x.queue = x.queue.filter(n => n !== name); }); continue; }
          const m = { sha: shas.get(path) || null };
          let r;
          if (m.sha === l) r = { ok: true, sha: l };
          else if (m.sha && !(b && b.c === m.sha)) { r = await keepBoth(c, name, text, m.sha); if (!r.ok) { failed(r); return r; } done++; continue; }
          else r = await c.put(path, text, m.sha, saveMsg(name));
          if (!r.ok && r.kind === 'conflict') {
            let m2 = await c.meta(path);
            /* LIVE (2026-11-08): GitHub can refuse a commit when another file of the branch was committed at the same moment (a heartbeat
               of another device); the file itself is unchanged: send it once more. Changed: both kept, as before. */
            if (m2.ok && m2.sha === m.sha) { r = await c.put(path, text, m.sha, saveMsg(name)); if (!r.ok && r.kind === 'conflict') m2 = await c.meta(path); }
            if (!r.ok && r.kind === 'conflict') { r = await keepBoth(c, name, text, m2.ok ? m2.sha : null); if (!r.ok) { failed(r); return r; } done++; continue; }
          }
          if (!r.ok) { failed(r); return r; }
          shas.set(path, r.sha);
          mut(x => { x.base[name] = { c: r.sha, l }; x.queue = x.queue.filter(n => n !== name); });
          if (cloud) cloud.set(name, { sha: r.sha, path });
          done++;
        }
        err = null; backoff = 0; nextTry = 0;
        return { ok: true, done };
      } finally { busy = false; unlock(); }
    }
    /* refreshCloud(): the files on GitHub for this tool -> cloud (Map name -> { sha, path }) */
    async function refreshCloud() {
      if (!configured_()) { cloud = null; return { ok: false, kind: 'off' }; }
      const r = await treeOf(client(S(), o.fetch, tokHooks), 0);   // LIVE: the same one request as client.list(), kept for poll()
      if (!r.ok) { cloudErr = r; return r; }
      cloudErr = null; cloud = new Map();
      r.files.forEach((sha, p) => { const f = p.slice(folder.length + 1); if (f.indexOf('/') >= 0) return; const n = nameOf(f); if (n != null) cloud.set(n, { sha, path: p }); });   // files directly in the folder only (not .presence/)
      return { ok: true, count: cloud.size };
    }
    /* status of one name: synced | pending | local | removed | cloud | cloud-newer | conflict | unknown */
    function statusOf(name, v) {
      v = v || st() || { base: {}, queue: [], conflicts: {} };
      const isLocal = store.has(name), cf = cloud ? cloud.get(name) : undefined, b = v.base[name];
      if (!isLocal) return cf ? 'cloud' : null;
      const l = localSha(name);
      if (v.conflicts[name]) return 'conflict';
      if (v.hold && v.hold[name] && !cf && !b) return 'local';   // "This browser only" (STDS)
      if (!cloud) return v.queue.indexOf(name) >= 0 ? 'pending' : b && b.l === l ? 'synced' : 'unknown';
      if (!cf) return v.queue.indexOf(name) >= 0 ? 'pending' : b ? (b.l === l ? 'removed' : 'pending') : 'local';
      if (cf.sha === l || (b && b.c === cf.sha && b.l === l)) return 'synced';
      if (b && b.l === l) return 'cloud-newer';
      if (b && b.c === cf.sha) return 'pending';
      return 'conflict';
    }
    function rows() {
      const v = st(); const names = new Set(store.list().map(i => i.name)); if (cloud) cloud.forEach((x, n) => names.add(n));
      return [...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })).map(n => ({ name: n, status: statusOf(n, v), conflict: v && v.conflicts[n] || null }));
    }
    async function upload(name) { scan(true); mut(v => { if (v.hold) { delete v.hold[name]; if (!Object.keys(v.hold).length) delete v.hold; } if (store.has(name) && v.queue.indexOf(name) < 0) v.queue.push(name); }); return flush(true, true); }
    async function uploadAll() { scan(true); mut(v => { v.asked = true; store.list().forEach(i => { if (v.queue.indexOf(i.name) < 0 && !(v.hold && v.hold[i.name]) && !(v.base[i.name] && v.base[i.name].l === v.seen[i.name])) v.queue.push(i.name); }); }); return flush(true, true); }
    /* hold(name, on) (STDS): "This browser only": the project is not uploaded until Upload. Only while sync is set up (writes nothing
       otherwise). Call it before the save, so the background check never queues the new name. */
    function hold(name, on) {
      if (!configured_()) return false; init();
      mut(v => { if (on) { v.hold = v.hold || {}; v.hold[name] = true; v.queue = v.queue.filter(n => n !== name); } else if (v.hold) { delete v.hold[name]; if (!Object.keys(v.hold).length) delete v.hold; } });
      return true;
    }
    const held = name => { const v = st(); return !!(v && v.hold && v.hold[name]); };
    const skipFirst = () => mut(v => { v.asked = true; });
    /* download(name, replace): the GitHub file into this browser's list (store.save of fromFile(file)). replace false refuses an existing name. */
    async function download(name, replace) {
      if (store.has(name) && !replace) return { ok: false, error: 'exists', message: `A project named "${name}" is already in this browser.` };
      const c = client(S(), o.fetch, tokHooks), path = pathOf(name);
      const r = await c.raw(path); if (!r.ok) { err = r; return r; }
      let obj; try { obj = JSON.parse(r.text); } catch (e) { return { ok: false, error: 'format', message: `"${name}" on GitHub is not a JSON project file.` }; }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: 'format', message: `"${name}" on GitHub is not a project file of this tool.` };
      let state; try { state = fromFile(obj, name); } catch (e) { return { ok: false, error: 'format', message: `"${name}" on GitHub could not be read by this tool (${e.message}).` }; }
      if (state == null) return { ok: false, error: 'format', message: `"${name}" on GitHub is not a project file of this tool.` };
      const w = store.save(name, state); if (!w.ok) return w;
      const c2 = gitSha(r.text), l = localSha(name);
      mut(v => { v.base[name] = { c: c2, l }; v.seen[name] = l; v.queue = v.queue.filter(n => n !== name); delete v.conflicts[name]; });
      lastRaw = rawList();
      if (cloud) cloud.set(name, { sha: c2, path });
      return { ok: true, name };
    }
    /* useCloud(name): replace this browser's copy with GitHub's (after a conflict or when GitHub is newer). A local version that
       is not already kept elsewhere (synced, or kept as the conflict copy) is first kept as a conflict copy. */
    async function useCloud(name) {
      const v = st(), l = localSha(name), b = v && v.base[name], cf = v && v.conflicts[name];
      let copy = null;
      if (l && !(b && b.l === l) && !(cf && cf.l === l)) {
        const dev = (o.device || S().device || 'this device').replace(/[()]/g, ''), cn = uniqueName(`${name} (conflict ${dev} ${stamp(now())})`);
        const d = store.duplicate(name, cn); if (!d.ok) return d;
        note('conflict', `Your version of "${name}" is kept as "${cn}".`);
        copy = cn;
      }
      const r = await download(name, true);
      if (r.ok && copy) r.copy = copy;   // LIVE: the copy made here (loadCloud / undoLoad)
      return r;
    }
    /* keepMine(name): replace GitHub's file with this browser's version (explicit, after a conflict or when GitHub is newer). */
    async function keepMine(name) {
      const c = client(S(), o.fetch, tokHooks), path = pathOf(name), text = fileText(name); if (text == null) return { ok: false, message: 'Not in this browser.' };
      const m = await c.meta(path); if (!m.ok) { err = m; return m; }
      const r = await c.put(path, text, m.sha, `${label}: save "${name}" (replacing the GitHub version)`);
      if (!r.ok) { err = r; return r; }
      noteSha(path, r.sha);
      const l = gitSha(text);
      mut(v => { v.base[name] = { c: r.sha, l }; v.seen[name] = l; v.queue = v.queue.filter(n => n !== name); delete v.conflicts[name]; });
      if (cloud) cloud.set(name, { sha: r.sha, path });
      return { ok: true };
    }
    /* deleteCloud(name): explicit only (the dialog asks first). The local copy is not touched. */
    async function deleteCloud(name) {
      const c = client(S(), o.fetch, tokHooks), path = pathOf(name);
      const m = await c.meta(path); if (!m.ok) { err = m; return m; }
      if (!m.sha) { if (cloud) cloud.delete(name); mut(v => { delete v.base[name]; }); return { ok: true }; }
      const r = await c.del(path, m.sha, `${label}: delete "${name}"`); if (!r.ok) { err = r; return r; }
      noteSha(path, null);
      if (cloud) cloud.delete(name); mut(v => { delete v.base[name]; delete v.conflicts[name]; });
      return { ok: true };
    }
    /* ---------- LIVE (2026-11-08): the open project ---------- */
    /* poll(name, po): has GitHub's file of the open project changed? One tree request, reused when this page read the tree less than
       po.maxAge ms ago (default 25 s: a background upload just read it). Waits out an offline / rate-limit backoff (nextTry) unless
       po.force. With po.presence !== false also the other devices' heartbeats of the project (presenceOf).
       -> { ok, state, cloudSha, localSha, base, conflict, presence }
          state: same (GitHub has what this browser last synced, or the same text) | changed (GitHub changed, this browser's saved copy
          did not) | both (both changed since the last sync, or never synced here and different) | gone (deleted on GitHub) |
          none (not on GitHub, never synced here) | held ("This browser only") */
    async function poll(name, po) {
      po = po || {};
      if (!configured_()) return { ok: false, kind: 'off' };
      if (!live(storage).watch) return { ok: false, kind: 'disabled' };
      if (!po.force && now() < nextTry) return { ok: true, waiting: true };
      if (!store.has(name)) return { ok: false, kind: 'missing' };
      init();
      const t = await treeOf(client(S(), o.fetch, tokHooks), po.maxAge == null ? LIVE.poll * 0.8 : po.maxAge);   // 24 s
      if (!t.ok) { failed(t); return t; }
      if (err && (err.kind === 'offline' || err.kind === 'rate')) { err = null; backoff = 0; nextTry = 0; }   // reachable again
      const path = pathOf(name), cs = t.files.get(path) || null, v = st() || { base: {}, conflicts: {} }, b = v.base[name] || null, l = localSha(name);
      if (cloud) { if (cs) cloud.set(name, { sha: cs, path }); else cloud.delete(name); }
      let state;
      if (v.hold && v.hold[name] && !b) state = 'held';
      else if (!cs) state = b ? 'gone' : 'none';
      else if (cs === l || (b && b.c === cs)) state = 'same';
      else if (b && b.l === l) state = 'changed';
      else state = 'both';
      const presence = po.presence === false ? [] : await presenceOf(name, t.files);
      return { ok: true, state, cloudSha: cs, localSha: l, base: b, conflict: v.conflicts[name] || null, presence };
    }
    /* changeInfo(name, sha): who changed GitHub's file, and when: { device (from the commit message "... (from <device>)", or null for
       a commit made before LIVE / by hand), at (ms, the commit time) }. One request per new sha (kept for this page). */
    const who = {};
    async function changeInfo(name, sha) {
      if (sha && who[sha]) return who[sha];
      const r = await client(S(), o.fetch, tokHooks).commits(pathOf(name));
      if (!r.ok) return { device: null, at: null, error: r.kind };
      const k = (Array.isArray(r.json) && r.json[0] && r.json[0].commit) || {}, msg = String(k.message || '').split('\n')[0];
      const m = /\(from ([^()]{1,60})\)\s*$/.exec(msg), at = Date.parse((k.committer && k.committer.date) || (k.author && k.author.date) || '') || null;
      const res = { device: m ? m[1].trim() : null, at };
      if (sha) who[sha] = res;
      return res;
    }
    /* loadCloud(name): "Load it": GitHub's version into this browser's list (useCloud: a version of this browser that is not kept
       anywhere is first kept as a conflict copy). -> { ok, copy?, undo } (undo: what undoLoad needs). The tool then opens the name. */
    async function loadCloud(name) {
      const v = st() || { base: {}, seen: {}, queue: [], conflicts: {} };
      const undo = { name, text: fileText(name), base: v.base[name] || null, conflict: v.conflicts[name] || null };
      const r = await useCloud(name);
      if (!r.ok) return r;
      undo.copy = r.copy || (undo.conflict && undo.conflict.copy) || null;
      undo.cloudSha = (cloud && cloud.get(name) || {}).sha || ((st() || { base: {} }).base[name] || {}).c || null;
      return Object.assign({}, r, { undo });
    }
    /* undoLoad(undo): this browser's previous version back under the name (fromFile of its file text, the way a download is saved) and
       the name's sync bookkeeping as before the load. A previous version GitHub does not have shows as "conflict" (its copy stays in the
       list). Nothing is uploaded or deleted on GitHub. */
    function undoLoad(u) {
      if (!u || u.text == null) return { ok: false, message: 'Nothing to undo.' };
      let state; try { state = fromFile(JSON.parse(u.text), u.name); } catch (e) { return { ok: false, message: `The previous version could not be read back (${e.message}).` }; }
      if (state == null) return { ok: false, message: 'The previous version could not be read back.' };
      const w = store.save(u.name, state); if (!w.ok) return w;
      const l = localSha(u.name);
      mut(v => {
        if (u.base) v.base[u.name] = u.base; else delete v.base[u.name];
        v.seen[u.name] = l; v.queue = v.queue.filter(n => n !== u.name);
        if (u.conflict) v.conflicts[u.name] = u.conflict;
        else if (!(u.base && u.base.l === l)) v.conflicts[u.name] = { copy: u.copy, l, c: u.cloudSha || null, t: now() };
        else delete v.conflicts[u.name];
      });
      lastRaw = rawList();
      return { ok: true, name: u.name };
    }
    /* presence: projects/<tool>/.presence/<safe name>.<device id>.json = { v:1, app:'presence', tool, project, device, id, since, at }
       (ISO times). In a sub-folder, so the project listing (refreshCloud, files directly in projects/<tool>/) never shows it. */
    const presDir = `${folder}/.presence`, PKEY = `${KEY}.presence.${o.tool}`;
    const presPath = (name, id) => `${presDir}/${safeName(name)}.${id}.json`;
    function presIn(files, name) {   // the heartbeat files of one project: [{ path, id, sha }]
      const pre = `${presDir}/${safeName(name)}.`, out = [];
      files.forEach((sha, p) => { if (p.indexOf(pre) !== 0 || !/\.json$/.test(p)) return; const id = p.slice(pre.length, -5); if (ID_RX.test(id)) out.push({ path: p, id, sha }); });
      return out;
    }
    const seenP = {};   // path -> { sha, info, seenAt, checkedAt, changed } (this page only)
    /* presenceOf(name, files): the OTHER devices' heartbeats of the project: [{ id, device, since, at, fresh }]. A file is read (one
       request) only when its sha is new to this page. */
    async function presenceOf(name, files) {
      const mine = deviceId(storage, false), out = [];
      for (const f of presIn(files, name)) {
        if (f.id === mine) continue;
        let p = seenP[f.path];
        if (!p || p.sha !== f.sha) {
          const r = await client(S(), o.fetch, tokHooks).raw(f.path);
          if (!r.ok) { if (r.kind === 'offline' || r.kind === 'rate') { failed(r); break; } continue; }
          let info = null; try { const j = JSON.parse(r.text); if (j && typeof j === 'object') info = { device: String(j.device || '').slice(0, 60), since: Date.parse(j.since) || null, at: Date.parse(j.at) || null }; } catch (e) { info = null; }
          p = seenP[f.path] = { sha: f.sha, info, seenAt: now(), checkedAt: now(), changed: !!(p && now() - p.checkedAt < LIVE.stale) };   // changed: seen to change while this page watched
        } else p.checkedAt = now();
        if (!p.info) continue;
        out.push({ id: f.id, device: p.info.device, since: p.info.since, at: p.info.at, fresh: presenceFresh({ at: p.info.at, seenAt: p.seenAt, changed: p.changed }, now()) });
      }
      return out;
    }
    /* others(name, po): the fresh heartbeats of other devices (before opening a project): the tree reused when younger than po.maxAge
       (default LIVE.poll, 30 s). -> { ok, list } */
    async function others(name, po) {
      po = po || {};
      if (!configured_() || !live(storage).watch) return { ok: true, list: [] };
      if (now() < nextTry) return { ok: true, list: [], waiting: true };
      const t = await treeOf(client(S(), o.fetch, tokHooks), po.maxAge == null ? LIVE.poll : po.maxAge); if (!t.ok) return t;
      return { ok: true, list: (await presenceOf(name, t.files)).filter(x => x.fresh) };
    }
    function pst() { const v = readJSON(storage, PKEY); return v && v.v === 1 && v.files && typeof v.files === 'object' ? v : { v: 1, files: {} }; }
    function pmut(fn) {
      const v = pst(); const r = fn(v);
      Object.keys(v.files).forEach(k => { const f = v.files[k]; if (!f || typeof f !== 'object') { delete v.files[k]; return; }
        if (f.tabs) Object.keys(f.tabs).forEach(t => { if (now() - f.tabs[t] > LIVE.stale) delete f.tabs[t]; });
        if (now() - (f.at || 0) > 86400000 && !(f.tabs && Object.keys(f.tabs).length)) delete v.files[k]; });
      writeJSON(storage, PKEY, v); return r;
    }
    const iso = t => { try { return new Date(t).toISOString(); } catch (e) { return null; } };
    /* presenceHint(name): 'none' when the tree this page read less than two check intervals ago has no other device's heartbeat for
       the project (open at once), 'some' when it has one, 'unknown' when there is no recent tree (LIVE PR 3) */
    function presenceHint(name) {
      if (!lastTree || now() - lastTree.at > LIVE.poll * 2) return 'unknown';
      const mine = deviceId(storage, false); return presIn(lastTree.files, name).some(f => f.id !== mine) ? 'some' : 'none';
    }
    /* beat(name, po): write this device's heartbeat of the open project (create, or update with the file's sha). Not more than once a
       minute for the whole browser (another tab of the tool that wrote it less than 55 s ago counts) unless po.force. Never while an
       upload runs; waits out a backoff. */
    async function beat(name, po) {
      po = po || {};
      if (!configured_()) return { ok: false, kind: 'off' };
      if (!live(storage).watch) return { ok: false, kind: 'disabled' };
      if (busy || pbusy) return { ok: true, busy: true };
      if (now() < nextTry) return { ok: true, waiting: true };
      const id = deviceId(storage, true); if (!id) return { ok: false, kind: 'storage' };
      const path = presPath(name, id), rec = pst().files[path] || null, alive = !!(rec && rec.sha && now() - (rec.at || 0) < LIVE.stale);
      pmut(v => { const f = v.files[path] = v.files[path] || {}; f.tabs = f.tabs || {}; f.tabs[me] = now(); });
      if (!po.force && alive && now() - rec.at < LIVE.beat - 5000) return { ok: true, skipped: 'recent' };
      const since = alive && rec.since ? rec.since : now(), dev = devName();
      const text = JSON.stringify({ v: 1, app: 'presence', tool: o.tool, project: name, device: dev, id, since: iso(since), at: iso(now()) }, null, 1);
      const msg = `${label}: "${name}" open on ${dev || 'a device'} (presence)`;
      pbusy = true;
      try {
        const c = client(S(), o.fetch, tokHooks);
        let r = await c.put(path, text, (rec && rec.sha) || (lastTree && lastTree.files.get(path)) || null, msg);
        if (!r.ok && r.kind === 'conflict') { const m = await c.meta(path); if (m.ok) r = await c.put(path, text, m.sha, msg); }
        if (!r.ok) { if (r.kind === 'offline' || r.kind === 'rate') failed(r); return r; }
        noteSha(path, r.sha);
        pmut(v => { const f = v.files[path] = v.files[path] || {}; f.sha = r.sha; f.at = now(); f.since = since; f.tabs = f.tabs || {}; f.tabs[me] = now(); });
        return { ok: true, path, sha: r.sha };
      } finally { pbusy = false; }
    }
    /* leave(name, po): this tab closes the project: the heartbeat file is deleted when no other tab of this browser has it open
       (po.keepalive: sent while the page closes). */
    async function leave(name, po) {
      po = po || {};
      if (!configured_()) return { ok: false, kind: 'off' };
      const id = deviceId(storage, false); if (!id) return { ok: true, none: true };
      const path = presPath(name, id), rec = pst().files[path];
      if (!rec) return { ok: true, none: true };
      let kept = false;
      pmut(v => { const f = v.files[path]; if (!f) return; if (f.tabs) delete f.tabs[me]; kept = !!(f.tabs && Object.keys(f.tabs).some(k => now() - f.tabs[k] < LIVE.stale)); if (!kept) delete v.files[path]; });
      if (kept) return { ok: true, kept: true };
      const sha = rec.sha || (lastTree && lastTree.files.get(path)) || null; if (!sha) return { ok: true, none: true };
      const r = await client(S(), o.fetch, tokHooks).del(path, sha, `${label}: "${name}" closed on ${devName() || 'a device'} (presence)`, { keepalive: !!po.keepalive });
      if (r.ok || r.kind === 'notfound') noteSha(path, null);
      return r;
    }
    return { tool: o.tool, label, folder, pathOf, configured: configured_, init, scan, flush, refreshCloud, rows, statusOf, upload, uploadAll, skipFirst,
      download, useCloud, keepMine, deleteCloud, hold, held, notices, fileText, localSha,
      poll, changeInfo, loadCloud, undoLoad, presenceOf, others, beat, leave, presPath, presenceHint, live: () => live(storage), deviceId: () => deviceId(storage, false),
      state: st, cloud: () => cloud, cloudError: () => cloudErr, lastError: () => err, nextTry: () => nextTry, busy: () => busy,
      pending: () => { const v = st(); return v ? v.queue.length : 0; }, settings: S };
  }

  /* ---------------- browser UI (used by shared/projects-ui.js) ---------------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let cssDone = false;
  function css() {
    if (cssDone || typeof document === 'undefined') return; cssDone = true;
    const s = document.createElement('style'); s.setAttribute('data-sp', 'gh-css');
    s.textContent = [
      '.spGhBar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:9pt;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;margin:0 0 8px;}',
      '.spGhSt{display:inline-block;font-size:8.5pt;padding:1px 6px;border-radius:9px;border:1px solid #cbd5e1;white-space:nowrap;}',
      '.spGhSt.synced{background:#dcfce7;border-color:#86efac;color:#166534;} .spGhSt.pending,.spGhSt.local,.spGhSt.removed,.spGhSt.unknown{background:#f1f5f9;color:#334155;}',
      '.spGhSt.cloud-newer,.spGhSt.cloud{background:#e0f2fe;border-color:#7dd3fc;color:#075985;} .spGhSt.conflict{background:#fef3c7;border-color:#fcd34d;color:#92400e;}',
      '.spGhAsk{background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:6px 8px;margin:6px 0;font-size:9pt;}',
      'dialog.spGh label{display:block;margin:6px 0 2px;font-weight:600;font-size:9pt;} dialog.spGh input{font:inherit;font-size:10pt;padding:3px 6px;width:100%;box-sizing:border-box;border:1px solid #94a3b8;border-radius:4px;}',
      'dialog.spGh label.spGhChk{display:flex;gap:6px;align-items:flex-start;font-weight:600;margin:10px 0 0;} dialog.spGh label.spGhChk input{width:auto;margin:2px 0 0;flex:0 0 auto;} dialog.spGh label.spGhChk + .spNote{margin:2px 0 0 22px;}',   // LIVE
      'dialog.spGh .spGhRes{margin:8px 0;font-size:9pt;white-space:pre-wrap;} dialog.spGh .spGhBtns{margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;} dialog.spGh .spGhBtns button{margin-left:0;}',
      '.spGhToast{position:fixed;right:12px;bottom:12px;z-index:2147483000;max-width:min(420px,92vw);background:#fffbeb;color:#78350f;border:1px solid #f59e0b;border-radius:6px;padding:8px 28px 8px 10px;font:13px/1.35 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.15);}',
      '.spGhToast button{position:absolute;top:4px;right:4px;border:0;background:none;font-size:14px;cursor:pointer;color:#78350f;}',
      '.spGhTok{position:relative;z-index:2147482000;margin:0;padding:10px 14px;font:13px/1.45 system-ui,sans-serif;border-bottom:2px solid;}',   // TOKX
      '.spGhTok.soon{background:#fffbeb;color:#78350f;border-color:#f59e0b;} .spGhTok.bad{background:#fef2f2;color:#7f1d1d;border-color:#dc2626;}',
      '.spGhTok b{font-weight:700;} .spGhTok ol{margin:6px 0 4px 20px;padding:0;} .spGhTok ul{margin:2px 0 2px 18px;padding:0;} .spGhTok li{margin:2px 0;} .spGhTok .spGhTokB{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;}',
      '.spGhTok button{font:inherit;font-size:12px;padding:3px 10px;border:1px solid currentColor;border-radius:4px;background:#fff;color:inherit;cursor:pointer;} .spGhTok a{color:inherit;}',
      '@media print{.spGhToast,dialog.spGh,.spGhTok{display:none!important;}}'
    ].join('\n');
    document.head.appendChild(s);
  }
  function toast(text) {
    if (typeof document === 'undefined') return; css();
    const d = document.createElement('div'); d.className = 'spGhToast'; d.setAttribute('data-sp', 'gh-toast'); d.setAttribute('role', 'status');
    d.innerHTML = `<button type="button" aria-label="Close">×</button>${esc(text)}`;
    d.querySelector('button').onclick = () => d.remove();
    document.body.appendChild(d); setTimeout(() => d.remove(), 15000);
  }
  const LABEL = { synced: 'synced', pending: 'waiting to upload', local: 'this browser only', removed: 'not on GitHub (deleted there)', unknown: 'not checked yet',
    cloud: 'on GitHub only', 'cloud-newer': 'GitHub newer', conflict: 'conflict' };

  /* TOKX (2026-11-15): the token banner at the top of the page. Shown when sync is set up and the token was refused by GitHub, its date
     has passed, or it expires within 14 days (not after "Remind me tomorrow" today). The steps say how to make a new token and where
     to paste it; one paste covers every tool in this browser. Called at page load, every hour, after a 401 and after the dialog saves. */
  function tokenBanner(storage) {
    if (typeof document === 'undefined' || !document.body) return null;
    let n; try { n = tokenNotice(Object.assign({ configured: configured(settings(storage)), now: Date.now() }, tokenExpiry(storage))); } catch (e) { return null; }
    let el = document.getElementById('spGhTok');
    const show = n.level === 'refused' || n.level === 'expired' || n.level === 'soon';
    if (!show) { if (el) el.remove(); return null; }
    css();
    if (!el) { el = document.createElement('div'); el.id = 'spGhTok'; el.setAttribute('data-sp', 'gh-token'); el.setAttribute('role', 'alert'); document.body.insertBefore(el, document.body.firstChild); }
    const s = settings(storage), repo = esc(`${s.owner}/${s.repo}`), when = n.date ? new Date(n.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
    const head = n.level === 'refused' ? `<b>GitHub sync is paused: GitHub refused the access token</b> (it has expired, or was revoked or changed).`
      : n.level === 'expired' ? `<b>GitHub sync is paused: the access token expired on ${when}.</b>`
      : `<b>The GitHub access token expires ${n.days === 0 ? 'today' : n.days === 1 ? 'tomorrow' : 'in ' + n.days + ' days'} (${when}).</b> Make a new one before then so sync does not stop.`;
    const safe = n.level === 'soon' ? '' : ` Your work is safe: saves are kept in this browser and marked "waiting to upload"; they upload by themselves once a new token is pasted.`;
    el.className = 'spGhTok ' + (n.level === 'soon' ? 'soon' : 'bad');
    el.innerHTML = `${head}${safe}
      <ol>
        <li>On <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">github.com/settings/personal-access-tokens</a> (your picture → <b>Settings</b> → <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Fine-grained tokens</b>), open the sync token (for example "Structural tools sync") and click <b>Regenerate token</b> (it keeps the repositories and permissions); or click <b>Generate new token</b> with:
          <ul><li><b>Repository access:</b> <b>Only select repositories</b> = <b>${esc(s.repo)}</b>; also <b>Structural_References</b> if you use the Crane Pick app's crane library (the app reads it with this same token; it only needs Contents: Read there);</li>
          <li><b>Permissions:</b> <b>Contents: Read and write</b> (GitHub applies it to each repository picked); everything else <b>No access</b>.</li></ul></li>
        <li>Pick the new <b>Expiration</b> (for example 1 year), then copy the token (it starts with <code>github_pat_</code>; GitHub shows it only once).</li>
        <li>Here, click <b>Open Cloud sync settings</b>, paste it into <b>Fine-grained access token</b>, enter the new <b>Token expires on</b> date, click <b>Test connection</b>, then <b>Close</b>.</li>
        <li>Paste the token into each browser you use, on every computer (step 3 once per browser; one paste covers every tool in that browser). Repository: ${repo}.</li>
      </ol>
      <div class="spGhTokB"><button type="button" data-tok="open">Open Cloud sync settings</button>${n.level === 'soon' ? '<button type="button" data-tok="later">Remind me tomorrow</button>' : ''}</div>`;
    el.onclick = e => { const b = e.target.closest('[data-tok]'); if (!b) return;
      if (b.dataset.tok === 'open') settingsDialog(storage, () => tokenBanner(storage));
      if (b.dataset.tok === 'later') { saveTokenExpiry(storage, { snooze: ymd(Date.now()) }); tokenBanner(storage); } };
    return el;
  }
  /* TOKX: check at page load and every hour, on every page that loads this file (only while sync is set up; reads storage only) */
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const go = () => { let st = null; try { st = window.localStorage; } catch (e) { return; } tokenBanner(st); setInterval(() => tokenBanner(st), 3600000);
      // another tab or frame of this browser noted a 401, a new token or a date: redraw here too (no request; storage only)
      window.addEventListener('storage', e => { if (e.key == null || e.key === KEY || e.key === EXP_KEY) tokenBanner(st); }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else setTimeout(go, 0);
  }

  /* the Cloud sync (GitHub) settings dialog: one per page */
  let setDlg = null;
  function settingsDialog(storage, after) {
    css();
    if (!setDlg) {
      setDlg = document.createElement('dialog'); setDlg.className = 'spLib spGh'; setDlg.setAttribute('data-sp', 'gh-dialog'); setDlg.id = 'spGhDlg';
      document.body.appendChild(setDlg);
    }
    const d = setDlg, s = settings(storage), L = live(storage), X = tokenExpiry(storage);
    d.innerHTML = `<div class="spHead"><strong>Cloud sync (GitHub)</strong><span><button type="button" data-gh="close">Close</button></span></div>
      <p class="spNote">Copies the saved projects of every tool in this browser to your <b>private</b> GitHub repository, so they are on all your devices. The browser's list stays the working copy: the tools work offline as before, and changes are sent when GitHub can be reached. Autosave is not synced, only named projects. Setup steps: docs/github-sync-setup.md.</p>
      <label for="spGhOwner">GitHub account (owner)</label><input id="spGhOwner" autocomplete="off" spellcheck="false" value="${esc(s.owner || 'mlococo88')}">
      <label for="spGhRepo">Repository</label><input id="spGhRepo" autocomplete="off" spellcheck="false" value="${esc(s.repo || 'structural-projects')}">
      <label for="spGhBranch">Branch</label><input id="spGhBranch" autocomplete="off" spellcheck="false" value="${esc(s.branch || 'main')}">
      <label for="spGhToken">Fine-grained access token</label><input id="spGhToken" type="password" autocomplete="off" spellcheck="false" placeholder="${s.token ? 'saved: ' + esc(mask(s.token)) + ' (leave blank to keep it)' : 'github_pat_…'}">
      <label for="spGhExp">Token expires on</label><input id="spGhExp" type="date" value="${esc(X.date)}">
      <p class="spNote">${X.date ? `Expires ${esc(X.date)}${X.src === 'github' ? ' (read from GitHub)' : ''}. ` : ''}The date GitHub showed when the token was made (also on github.com → Settings → Developer settings → Fine-grained tokens). A banner at the top of every tool warns 14 days before, and says how to paste a new token.</p>
      <label for="spGhDevice">This device's name (used in conflict copies)</label><input id="spGhDevice" autocomplete="off" value="${esc(s.device)}" placeholder="e.g. Work laptop">
      <label class="spGhChk"><input type="checkbox" id="spGhAuto"${L.autoSave ? ' checked' : ''}> Auto-save open project every 30 s</label>
      <p class="spNote">While a <b>named</b> saved project is open and you change its inputs, they are saved into it about every 30 s (after a few seconds without a change) and uploaded. A new project with no name yet is never auto-saved. Untick to save only with Save.</p>
      <label class="spGhChk"><input type="checkbox" id="spGhWatch"${L.watch ? ' checked' : ''}> Check GitHub every 30 s for changes to the open project, and show who else has it open</label>
      <p class="spNote">When another device saved the project you have open, a banner offers <b>Load it</b> (with Undo) or <b>Keep mine</b>; nothing on screen is replaced without Load it. While a named project is open, this device also writes a small "open here" file next to it on GitHub (about once a minute while you use the page), so other devices can warn that it is open here. Paused while the tab is hidden.</p>
      <p class="spNote"><b>The token is stored in this browser's storage</b> (readable by anyone who can use this browser profile). It is sent only to api.github.com, is never shown again, and is never part of a project file. Use a token limited to this one repository, with Contents read and write only. Forget it on shared computers.</p>
      <div class="spGhBtns"><button type="button" data-gh="save">Save</button><button type="button" data-gh="test">Test connection</button><button type="button" class="spDel" data-gh="forget"${s.token ? '' : ' disabled'}>Forget token on this device</button></div>
      <div class="spGhRes" role="status"></div>`;
    const res = d.querySelector('.spGhRes'), val = id => d.querySelector('#' + id).value;
    d.onchange = e => {   // LIVE: the two boxes apply at once (bridgeSuite.v1.githubSync.live)
      if (!e.target || (e.target.id !== 'spGhAuto' && e.target.id !== 'spGhWatch')) return;
      const ok = saveLive(storage, { autoSave: d.querySelector('#spGhAuto').checked, watch: d.querySelector('#spGhWatch').checked });
      res.textContent = ok ? 'Saved (applies to every tool in this browser).' : 'Browser storage refused the write.';
    };
    const form = () => ({ owner: val('spGhOwner'), repo: val('spGhRepo'), branch: val('spGhBranch'), token: val('spGhToken'), device: val('spGhDevice') });
    d.onclick = async e => {
      if (e.target === d) { d.close(); return; }
      const b = e.target.closest('[data-gh]'); if (!b) return;
      const a = b.dataset.gh;
      if (a === 'close') { d.close(); return; }
      if (a === 'forget') { if (!confirm('Forget the GitHub token in this browser? Sync stops on this device until a token is pasted again. Nothing is deleted.')) return; forgetToken(storage); settingsDialog(storage, after); d.querySelector('.spGhRes').textContent = 'The token was removed from this browser.'; if (after) after(); return; }
      if (a === 'save' || a === 'test') {
        const newTok = !!val('spGhToken').trim(), exp = val('spGhExp');
        const r = saveSettings(storage, form()); d.querySelector('#spGhToken').value = '';
        if (!r.ok) { res.textContent = r.message; return; }
        // TOKX: the date as entered; a new token clears "refused" and any snooze (a still-bad token is refused again on the next request)
        // an unchanged date keeps its source (a date read from GitHub stays 'github', so GitHub's next date for a new token replaces it)
        const X0 = tokenExpiry(storage); saveTokenExpiry(storage, Object.assign(exp === X0.date ? {} : { date: exp, src: 'entered' }, newTok ? { refusedAt: 0, snooze: '' } : {}));
        tokenBanner(storage);
        if (a === 'save') { settingsDialog(storage, after); d.querySelector('.spGhRes').textContent = 'Saved.' + (configured(settings(storage)) ? ' Sync is on for every tool in this browser.' : ' Paste a token to turn sync on.'); if (after) after(); return; }
        res.textContent = 'Testing…';
        const t = await testConnection(storage); settingsDialog(storage, after); d.querySelector('.spGhRes').textContent = t.message; if (after) after();
      }
    };
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    return d;
  }
  /* testConnection(storage): reads the repository and the branch; never writes. */
  async function testConnection(storage, fetchFn) {
    const s = settings(storage); if (!configured(s)) return { ok: false, message: 'Enter the account, the repository and a token first.' };
    const c = client(s, fetchFn || ((u, i) => window.fetch(u, i)), { expiry: h => noteExpiry(storage, h),
      status: st => { if (st === 401) saveTokenExpiry(storage, { refusedAt: Date.now() }); else if (st >= 200 && st < 300) saveTokenExpiry(storage, { refusedAt: 0 }); } });   // TOKX
    const r = await c.repo(); if (!r.ok) return { ok: false, message: 'Not connected. ' + r.message };
    const j = r.json || {}, lines = [`Connected to ${s.owner}/${s.repo}.`];
    lines.push(j.private === false ? 'WARNING: this repository is PUBLIC. Anyone can read the projects. Make it private (Settings, Danger Zone, Change visibility) before syncing.' : 'The repository is private.');
    if (j.permissions && j.permissions.push === false) lines.push('WARNING: no write access to it. The token needs Contents: Read and write.');
    const br = await c.branch();
    if (!br.ok) lines.push(br.kind === 'notfound' ? `The branch "${s.branch}" does not exist. A new repository needs a first file (tick "Add a README file" when you create it), or use its default branch${j.default_branch ? ' "' + j.default_branch + '"' : ''}.` : br.message);
    else lines.push(`Branch "${s.branch}" found. Writing is checked on the first save.`);
    { const X = tokenExpiry(storage); lines.push(X.date ? `Token expires ${X.date}${X.src === 'github' ? ' (read from GitHub)' : ''}.` : 'Token expiry date not known: enter it in "Token expires on" to be warned before it expires.'); }   // TOKX
    return { ok: br.ok && j.private !== false, message: lines.join('\n') };
  }

  /* attach(ctx): ctx is the libraryDialog ctx (store, storage, open, changed, cloud = { tool, label, toFile, fromFile, space }).
     Returns the hooks libraryDialog calls: decorate(body, ui), shown(ui), renamed(a, b), deleted(name), note(). Starts a 3 s check
     of the tool's list (scan + flush) that does nothing while sync is off.
     A tool with its OWN project dialog or panel (GHS2, 2026-11-05) calls attach itself (ctx = { store, storage, open, changed, cloud })
     and, each time it draws its list: statusCell(name) -> the HTML of the GitHub status of one project (badge and its buttons; '' while
     sync is off) placed in that project's row, bind(rows element) once (one click listener for those buttons), and decorate(body, ui,
     { rows: false }) with body = an empty element above the rows: the bar, the first-sync offer and the "On GitHub only" rows go there.
     Outside a Saved projects dialog the bar carries the "Cloud sync (GitHub)…" settings button itself. */
  function attach(ctx) {
    css();
    const cfg = ctx.cloud || {};
    const eng = engine({ tool: cfg.tool, label: cfg.label, toFile: cfg.toFile, fromFile: cfg.fromFile, space: cfg.space, settle: cfg.settle, store: cfg.store || ctx.store, storage: ctx.storage,
      fetch: (u, i) => window.fetch(u, i), onNotice: n => { if (n.kind === 'conflict' || n.kind === 'error') toast(n.text); } });
    let ui = null, checking = false, msg = '';
    const redraw = () => { if (ui && ui.redraw) ui.redraw(); };
    async function tick(all) {   // all (BSS, 2026-11-06): also the projects still inside the settle time (after a Save)
      if (!eng.configured()) return;
      const q = eng.scan();
      const before = eng.lastError();
      const r = await eng.flush(q > 0 && !(before && before.kind === 'rate'), !!all);
      if (r && (r.done || r.ok === false || before !== eng.lastError())) { if (r.done && ctx.changed) ctx.changed(); redraw(); }
    }
    try { if (eng.configured()) eng.init(); } catch (e) { /* storage blocked: nothing to sync */ }   // projects in the list now = 'already here' (first-connect offer); later saves upload
    const timer = setInterval(() => { tick().catch(() => {}); }, 3000);
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', () => { tick().catch(() => {}); });
    async function shown(u) {
      ui = u; if (!eng.configured()) return;
      eng.scan(); checking = true; redraw();
      await eng.flush(true, true); await eng.refreshCloud(); checking = false; redraw();
    }
    async function run(p, after) {
      checking = true; redraw();
      let r; try { r = await p; } finally { checking = false; }
      msg = r && r.ok === false ? (r.message || r.error || 'Failed.') : '';
      if (after) after(r);
      if (ctx.changed) ctx.changed(); redraw(); return r;
    }
    function decorate(body, u, o) {
      ui = u;
      const dlg = body.closest('dialog'), own = !(dlg && dlg.querySelector('.spHead span'));   // own: a tool's own dialog / panel (GHS2)
      if (dlg && !own && !dlg.querySelector('[data-gh=setup]')) {
        const head = dlg.querySelector('.spHead span'); const b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-gh', 'setup'); b.textContent = 'Cloud sync (GitHub)…';
        b.onclick = () => settingsDialog(ctx.storage, () => { shown(ui); });
        if (head) head.insertBefore(b, head.firstChild);
      }
      const s = eng.settings(), on = configured(s);
      const bar = document.createElement('div'); bar.className = 'spGhBar'; bar.setAttribute('data-sp', 'gh-bar');
      if (!on) {
        bar.innerHTML = `<span>Cloud sync (GitHub): <b>off</b>${s.owner && !s.token ? ' (no token on this device)' : ''}. Projects stay in this browser.</span><button type="button" data-ghx="setup">Set up…</button>`;
        body.insertBefore(bar, body.firstChild); bindBody(body); return;
      }
      const v = eng.state(), pend = v ? v.queue.length : 0, ce = eng.cloudError(), le = eng.lastError();
      bar.innerHTML = `<span>Cloud sync: <b>${esc(s.owner)}/${esc(s.repo)}</b> (${esc(s.branch)})${checking ? ' · checking GitHub…' : ''}${pend ? ` · ${pend} waiting to upload` : ''}</span>`
        + `<button type="button" data-ghx="refresh">Sync now</button>` + (own ? `<button type="button" data-ghx="setup">Cloud sync (GitHub)…</button>` : '')
        + (ce ? `<span class="spErr" style="margin:0">${esc(ce.message)}</span>` : le ? `<span class="spErr" style="margin:0">${esc(le.message)}</span>` : '')
        + (msg ? `<span class="spErr" style="margin:0">${esc(msg)}</span>` : '')
        + `<span class="spNote" style="margin:0;flex-basis:100%">Autosave is not synced, only named projects. Files: ${esc(eng.folder)}/ in the repository.</span>`;
      body.insertBefore(bar, body.firstChild);
      if (v && !v.asked) {
        const n = store().list().length;
        if (n) { const a = document.createElement('div'); a.className = 'spGhAsk'; a.setAttribute('data-sp', 'gh-ask');
          a.innerHTML = `First sync of this tool on this device: upload the ${n} project${n > 1 ? 's' : ''} saved in this browser to GitHub? Nothing in this browser is deleted or changed. <button type="button" data-ghx="upall">Upload all</button><button type="button" data-ghx="skip">Not now</button>`;
          bar.after(a); }
      }
      const rows = eng.rows(), byName = new Map(rows.map(r => [r.name, r]));
      const table = o && o.rows === false ? null : body.querySelector('table');   // rows: false: the tool placed statusCell() in its rows
      if (table) {
        const hr = table.querySelector('thead tr'); if (hr && hr.lastElementChild) { const th = document.createElement('th'); th.textContent = 'GitHub'; hr.insertBefore(th, hr.lastElementChild); }
        table.querySelectorAll('tbody tr').forEach(tr => {
          const ob = tr.querySelector('[data-spa=open]'); if (!ob) return; const name = decodeURIComponent(ob.dataset.n || ''), r = byName.get(name);
          const td = document.createElement('td'); td.innerHTML = cell(name, r ? r.status : null, r && r.conflict); tr.insertBefore(td, tr.lastElementChild);
        });
      }
      const only = o && o.only === false ? [] : rows.filter(r => r.status === 'cloud');   // only: false: the dialog lists them in its own table (STDS)
      if (only.length) {
        const w = document.createElement('div'); w.setAttribute('data-sp', 'gh-only'); w.className = 'spScroll';
        w.innerHTML = `<p class="spNote" style="font-weight:600;color:#075985">On GitHub only (not in this browser):</p><table><tbody>${only.map(r => `<tr><td>${esc(r.name)}</td><td>${cell(r.name, 'cloud')}</td><td class="spAct">`
          + `<button type="button" data-ghx="open" data-n="${encodeURIComponent(r.name)}">Open</button><button type="button" data-ghx="get" data-n="${encodeURIComponent(r.name)}">Download to this browser</button>`
          + `<button type="button" class="spDel" data-ghx="delcloud" data-n="${encodeURIComponent(r.name)}">Delete from GitHub</button></td></tr>`).join('')}</tbody></table>`;
        const after = body.querySelector('.spScroll') || bar; after.after(w);
      }
      bindBody(body);
    }
    function cell(name, stt, cf) {
      if (!stt) return '';
      const n = encodeURIComponent(name), B = (a, t, c) => ` <button type="button" data-ghx="${a}" data-n="${n}"${c ? ` class="${c}"` : ''}>${t}</button>`;
      let h = `<span class="spGhSt ${stt}" data-gh-status="${stt}"${cf ? ` title="Your version is kept as: ${esc(cf.copy)}"` : ''}>${LABEL[stt] || stt}</span>`;
      if (stt === 'local' || stt === 'removed') h += B('up', 'Upload');
      if (stt === 'cloud-newer') h += B('usecloud', 'Get GitHub version');
      if (stt === 'conflict') h += B('usecloud', 'Use GitHub version') + B('keepmine', 'Keep mine');
      return h;
    }
    const store = () => cfg.store || ctx.store;   // cfg.store (STDS-B, 2026-11-06): the list the sync works on, when it differs from the dialog's (a by-name view: newest of each name)
    /* statusCell(name): the GitHub status cell of one project for a tool's own list (GHS2); '' while sync is off */
    function statusCell(name) {
      if (!eng.configured()) return '';
      const v = eng.state() || undefined, s = eng.statusOf(name, v);
      return `<span data-sp="gh-cell">${cell(name, s, v && v.conflicts[name])}</span>`;
    }
    function bindBody(body) {
      if (body.__gh) return; body.__gh = true;
      body.addEventListener('click', e => {
        const b = e.target.closest('[data-ghx]'); if (!b) return; const a = b.dataset.ghx, name = decodeURIComponent(b.dataset.n || '');
        if (a === 'setup') { settingsDialog(ctx.storage, () => { shown(ui); }); return; }
        if (a === 'refresh') { msg = ''; shown(ui); return; }
        if (a === 'upall') { run(eng.uploadAll().then(r => r.ok === false ? r : eng.refreshCloud())); return; }
        if (a === 'skip') { eng.skipFirst(); redraw(); return; }
        if (a === 'up') { run(eng.upload(name).then(r => r.ok === false ? r : eng.refreshCloud())); return; }
        if (a === 'get') { run(eng.download(name, false)); return; }
        if (a === 'open') { run(eng.download(name, false), r => { if (r && r.ok && ctx.open(name) !== false && ui && ui.close) ui.close(); }); return; }
        if (a === 'usecloud') {
          const cf = (eng.state() || { conflicts: {} }).conflicts[name];
          if (!confirm(`Replace "${name}" in this browser with the version on GitHub?${cf ? ` Your version stays in the list as "${cf.copy}".` : ' Your version in this browser is the last one synced, so it is also in the GitHub history.'}`)) return;
          run(eng.useCloud(name)); return;
        }
        if (a === 'keepmine') { if (!confirm(`Replace the GitHub version of "${name}" with the version in this browser? The GitHub version stays in the repository history only.`)) return; run(eng.keepMine(name)); return; }
        if (a === 'delcloud') { if (!confirm(`Delete "${name}" from GitHub? It is not in this browser, so after this it is only in the repository history. This affects every device.`)) return; run(eng.deleteCloud(name)); }
      });
    }
    /* after a rename / delete in the dialog: the GitHub file of the old name is deleted only when the user says so */
    function renamed(a, b) {
      if (!eng.configured()) return; if (eng.held(a)) { eng.hold(b, true); eng.hold(a, false); } eng.scan(); const cl = eng.cloud();
      if (cl && cl.has(a) && !store().has(a) && confirm(`"${a}" is also on GitHub. The new name "${b}" is uploaded. Delete the old name "${a}" from GitHub? (Cancel keeps it there.)`)) run(eng.deleteCloud(a));
      else tick().catch(() => {});
    }
    function deleted(name) {
      if (!eng.configured()) return; eng.scan(); const cl = eng.cloud();
      if (cl && cl.has(name) && !store().has(name) && confirm(`Also delete "${name}" from GitHub? This affects every device. (Cancel keeps the GitHub copy; it is listed as "on GitHub only".)`)) run(eng.deleteCloud(name));
      else redraw();
    }
    const note = () => configured(eng.settings()) ? '<p class="spNote">Saved projects are kept in this browser and copied to GitHub (see the bar above). Export JSON still makes a file you can back up.</p>' : null;
    return { engine: eng, decorate, shown, renamed, deleted, note, tick, statusCell, cell, bind: bindBody, stop: () => clearInterval(timer) };
  }

  window.SharedGitHubSync = { API, KEY, settings, saveSettings, forgetToken, configured, mask, safeName, nameOf, gitSha, b64, unb64, client, engine,
    tokenExpiry, saveTokenExpiry, parseExpiryHeader, tokenNotice, tokenBanner,   // TOKX (2026-11-15)
    attach, testConnection, settingsDialog, stamp,
    LIVE, LIVE_KEY, DEV_KEY, live, saveLive, deviceId, autoSaveDue, pollDue, beatDue, presenceFresh };
})();
