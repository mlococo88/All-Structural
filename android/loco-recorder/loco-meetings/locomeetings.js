/* LocoMeetings (formerly LocoCaptions): saves Microsoft Teams live captions (Teams on the web) with speaker names.
 * Runs as a bookmarklet; index.html turns this file's text into the bookmark.
 * Reads only the captions shown on your screen; nothing leaves the browser.
 * Teams page structure (Dec 2026): each caption row is .fui-ChatMessageCompact with
 * [data-tid="author"] and [data-tid="closed-caption-text"]; Teams rewrites the newest
 * row as it hears more, and reuses rows as the list scrolls. */
(function () {
  var VERSION = 'Dec 23 B';
  var running = window.__locoMeetings;
  if (running && running.version === VERSION) { running.show(); return; }
  if (running) {
    alert('LocoMeetings: an older copy is still running in this tab. Reload the Teams tab (F5), then click the bookmark again. Reloading drops you from the call, so rejoin after.');
    return;
  }
  try { main(); } catch (err) { window.__locoMeetings = null; alert('LocoMeetings could not start: ' + (err && err.message)); }

  function main() {
  // Storage keys keep the old name so existing captures and Past carry over.
  var KEY = 'locoCaptions.session';
  var HIST = 'locoCaptions.history';   // past meetings, newest first
  var HIST_MAX = 40;
  var LEAVE = "button[data-tid='hangup-main-btn'],button[data-tid='hangup-leave-button'],button[data-tid='hangup-end-meeting-button']," +
              "button[data-tid='hangup-button'],button[data-tid='anon-hangup-button'],#hangup-button";
  var entries = [];               // {a: speaker, t: text, at: ms}; marks {k:'mark', at}; notes {k:'note', t, at}
  var people = [];                // attendee names (People list + speakers)
  var myNotes = '';               // the notes panel text
  var actions = [];               // {who, what, due, done}
  var PEOPLE_BTN = "button[data-tid='calling-toolbar-people-button'],button[id='roster-button']";
  var ROSTER = "[role='tree'][aria-label='Attendees']";
  var ROSTER_ITEM = "[data-tid^='participantsInCall-']";
  var ROSTER_NAME = "[id^='roster-avatar-img-']";
  var peopleTried = false;
  var map = new WeakMap();        // caption row element -> index in entries
  var started = Date.now();
  var title = (document.title || 'Teams meeting').replace(/\s*\|\s*Microsoft Teams.*$/i, '').replace(/^\(\d+\)\s*/, '').trim() || 'Teams meeting';
  var CC_PANEL = "[data-tid='closed-caption-renderer-wrapper'],[data-tid='closed-caption-v2-window-wrapper'],[data-tid='closed-captions-renderer']";
  var MORE = "button[data-tid='more-button'],button[id='callingButtons-showMoreBtn']";
  var MORE_OPEN = "button[data-tid='more-button'][aria-expanded='true'],button[id='callingButtons-showMoreBtn'][aria-expanded='true']";
  var CC_TOGGLE = "[id='closed-captions-button'][data-tid^='closed-captions-button-']";
  var LANG_MENU = "div[id='LanguageSpeechMenuControl-id']";
  var CC_TURN_ON = "div[id='closed-captions-button']";
  var ccTries = 0, ccBusy = false, ccNote = '';
  var dirty = false, unsaved = false, stopped = false, lastFound = 0, lastSaved = 0;
  var inMeetingSeen = false, outSince = 0, lastNote = '';

  try {
    var prev = JSON.parse(localStorage.getItem(KEY) || 'null');
    var prevHas = prev && ((prev.entries && prev.entries.length) || (prev.notes || '').trim() || (prev.actions && prev.actions.length));
    if (prevHas && Date.now() - prev.saved < 4 * 3600 * 1000 &&
        confirm('LocoMeetings: carry on with the capture from ' + new Date(prev.started).toLocaleTimeString() +
                ' (' + (prev.entries || []).length + ' lines)?\nCancel starts a new one (the old one stays under Past).')) {
      entries = prev.entries || []; started = prev.started; title = prev.title || title; people = prev.people || [];
      myNotes = prev.notes || ''; actions = prev.actions || []; unsaved = true;
    } else if (prevHas) {
      archive(prev.title, prev.started, prev.entries || [], prev.people || [], prev.notes || '', prev.actions || []);
      localStorage.removeItem(KEY);
    }
  } catch (e) { /* storage blocked: capture still works */ }

  function history() { try { return JSON.parse(localStorage.getItem(HIST) || '[]'); } catch (e) { return []; } }
  /* Keeps a finished capture under Past (newest first; same meeting start replaces the old copy). */
  function hasContent() { return entries.length > 0 || myNotes.trim() !== '' || actions.length > 0; }
  function archive(t, st, ents, ppl, nts, acts) {
    if (!(ents && ents.length) && !(nts || '').trim() && !(acts && acts.length)) return;
    var h = history().filter(function (x) { return x.started !== st; });
    h.unshift({ title: t, started: st, lines: ents.length, text: build(t, st, ents, ppl, nts, acts) });
    saveHistory(h);
  }
  function saveHistory(h) {
    while (h.length > HIST_MAX) h.pop();
    for (var tries = 0; tries < 10; tries++) {
      try { localStorage.setItem(HIST, JSON.stringify(h)); return; } catch (e) { if (h.length > 1) h.pop(); else return; }
    }
  }
  function fileName(t, st) {
    return (t.replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Teams meeting') + ' ' +
           new Date(st).toISOString().slice(0, 10) + ' ' + hm(st).replace(/[^0-9APM]/g, '') + '.txt';
  }
  function download(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    var a = el('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }
  function inMeeting(doc) { return !!doc.querySelector(LEAVE); }

  /* Turns on Teams live captions for you: More > Captions (2026 layout), or
     More > Language and speech > Show live captions (older layout). Never clicks
     a captions toggle that already reports "on", which would turn them off. */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function captionsShowing() { return !!document.querySelector(CC_PANEL) || !!document.querySelector('[data-tid="closed-caption-text"]'); }
  /* Menu items by their label, for when Teams changes its internal ids. Skips our own panel. */
  function ours(x) { return !!root && root.contains(x); }
  function labelOf(x) { return ((x.getAttribute('aria-label') || '') + ' ' + (x.textContent || '')).replace(/\s+/g, ' ').trim(); }
  function menuItems() {
    return [].slice.call(document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="switch"]'))
      .filter(function (x) { return !ours(x) && x.getClientRects().length > 0; });
  }
  function findItem(re, notRe) {
    var all = menuItems();
    for (var i = 0; i < all.length; i++) {
      var l = labelOf(all[i]);
      if (re.test(l) && !(notRe && notRe.test(l))) return all[i];
    }
    return null;
  }
  function waitFor(fn, ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function poll() {
        var r = null;
        try { r = fn(); } catch (e) { }
        if (r || Date.now() - t0 > ms) res(r); else setTimeout(poll, 150);
      })();
    });
  }
  function isOn(x) {
    return x.getAttribute('data-tid') === 'closed-captions-button-on' || x.getAttribute('aria-checked') === 'true' ||
           x.getAttribute('aria-pressed') === 'true' || /hide live captions|turn off/i.test(labelOf(x));
  }
  function autoCaptions() {
    if (ccBusy || stopped || ccTries >= 2 || !inMeeting(document) || captionsShowing()) return;
    ccBusy = true; ccTries++; ccNote = 'Turning on captions…'; render();
    var more = document.querySelector(MORE);
    var seen = [];
    var closeMenu = function () {
      var m = document.querySelector(MORE_OPEN);
      if (m) m.click();
      else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    };
    var CAPTIONS = /^(captions|live captions|show live captions|turn on live captions)\b/i, NOT = /hide|turn off|stop|settings/i;
    (more && !document.querySelector(MORE_OPEN) ? (more.click(), Promise.resolve()) : Promise.resolve())
      .then(function () {
        return waitFor(function () {
          return document.querySelector(CC_TOGGLE) || findItem(CAPTIONS, NOT) ||
                 document.querySelector(LANG_MENU) || findItem(/language and speech/i);
        }, 3000);
      })
      .then(function (item) {
        seen = menuItems().map(labelOf).slice(0, 12);
        if (!item) return null;
        var l = labelOf(item);
        if (item.matches(LANG_MENU) || /language and speech/i.test(l)) {
          item.click();
          return waitFor(function () {
            var b = document.querySelector(CC_TURN_ON);
            if (b && !ours(b) && b.getClientRects().length > 0) return b;
            return findItem(/(show|turn on).*captions/i, NOT) || findItem(CAPTIONS, NOT);
          }, 3000).then(function (sub) {
            if (!sub) { seen = menuItems().map(labelOf).slice(0, 12); return null; }
            if (!isOn(sub)) sub.click();
            return wait(800);
          });
        }
        if (!isOn(item)) item.click();
        return wait(800);
      })
      .then(function () { closeMenu(); return waitFor(captionsShowing, 4000); })
      .then(function () {
        ccBusy = false;
        if (captionsShowing()) ccNote = '';
        else if (ccTries < 2) { ccNote = ''; setTimeout(autoCaptions, 3000); }
        else ccNote = 'Couldn\'t turn on captions by itself. Turn them on: More › Language and speech › Show live captions.' +
                      (seen.length ? ' (Menu showed: ' + seen.join(' | ').slice(0, 220) + ')' : '') + ' ' + layoutCheck();
        render();
      }, function () { ccBusy = false; closeMenu(); });
  }

  function norm(s) { return s.toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim(); }
  /* Same caption, still being written: the two texts start the same way. */
  function related(a, b) {
    var x = norm(a), y = norm(b);
    if (!x || !y) return x === y;
    var n = Math.min(x.length, y.length), k = 0;
    while (k < n && x.charCodeAt(k) === y.charCodeAt(k)) k++;
    return k >= Math.min(n, Math.max(12, Math.floor(n * 0.6)));
  }
  function docs() {
    var out = [document];
    for (var i = 0; i < window.frames.length; i++) {
      try { if (window.frames[i].document) out.push(window.frames[i].document); } catch (e) { /* other site */ }
    }
    return out;
  }
  function textOf(el) { return ((el && (el.innerText || el.textContent)) || '').replace(/\s+/g, ' ').trim(); }

  /* The caption row around a caption text: Teams' row class, else the nearest parent that has the
     speaker's name and only this one caption. */
  function rowOf(t) {
    var row = t.closest('.fui-ChatMessageCompact');
    for (var x = t.parentElement, i = 0; !row && x && i < 8; x = x.parentElement, i++) {
      if (x.querySelectorAll('[data-tid="closed-caption-text"]').length > 1) break;
      if (x.querySelector('[data-tid="author"]')) row = x;
    }
    return row || t;
  }
  /* What this Teams page calls its caption parts (names only, never what was said), for fixing the script. */
  function layoutCheck() {
    var names = {}, frames = document.querySelectorAll('iframe').length;
    docs().forEach(function (doc) {
      doc.querySelectorAll('[data-tid*="caption" i],[id*="caption" i],[class*="caption" i]').forEach(function (x) {
        if (ours(x)) return;
        var n = x.getAttribute('data-tid') || x.id || (String(x.getAttribute('class')).match(/\S*caption\S*/i) || [''])[0];
        if (n) names[n] = (names[n] || 0) + 1;
      });
    });
    var list = Object.keys(names).slice(0, 8).map(function (n) { return n + ' x' + names[n]; });
    return 'Layout check: ' + (list.length ? list.join(', ') : 'nothing named caption') + '; frames ' + frames + '; ' + VERSION;
  }

  function scan() {
    if (stopped) return;
    raise(false);
    var now = Date.now(), found = 0;
    docs().forEach(function (doc) {
      var texts = doc.querySelectorAll('[data-tid="closed-caption-text"]');
      for (var r = 0; r < texts.length; r++) {
        var tEl = texts[r], el = rowOf(tEl);
        found++;
        var author = textOf(el.querySelector('[data-tid="author"]')) || 'Unknown';
        var text = textOf(tEl);
        if (!text) continue;
        var i = map.get(el);
        if (i !== undefined && entries[i] && !entries[i].k && entries[i].a === author && related(entries[i].t, text)) {
          if (entries[i].t !== text) { entries[i].t = text; dirty = unsaved = true; }
          continue;
        }
        var hit = -1;
        for (var j = entries.length - 1; j >= Math.max(0, entries.length - 40); j--) {
          var e = entries[j];
          if (!e.k && e.a === author && (e.t === text || related(e.t, text))) { hit = j; break; }
        }
        if (hit >= 0) {
          if (text.length > entries[hit].t.length) { entries[hit].t = text; dirty = unsaved = true; }
          map.set(el, hit);
        } else {
          entries.push({ a: author, t: text, at: now });
          map.set(el, entries.length - 1);
          dirty = unsaved = true;
        }
      }
    });
    if (found) lastFound = now;
    var inCall = found > 0 || docs().some(inMeeting);
    if (inCall) {
      inMeetingSeen = true; outSince = 0;
      if (!found && !captionsShowing()) autoCaptions();
      readPeople(false);
    } else if (inMeetingSeen && hasContent()) {
      if (!outSince) outSince = now;
      else if (now - outSince > 4000) finishMeeting('Meeting ended');
    }
    if (dirty && now - lastSaved > 5000) persist();
    render();
  }

  /* Meeting over (or Stop): download the .txt, keep it under Past, start fresh for the next meeting. */
  function finishMeeting(why) {
    var name = fileName(title, started);
    archive(title, started, entries, people, myNotes, actions);
    if (unsaved) download(name, transcript());
    lastNote = why + ': saved ' + name + ' to Downloads (also under Past).';
    entries = []; map = new WeakMap(); unsaved = false; dirty = false; inMeetingSeen = false; outSince = 0; ccTries = 0; ccNote = '';
    people = []; peopleTried = false; myNotes = ''; actions = [];
    if (notesTa) notesTa.value = '';
    if (drawActions) drawActions();
    started = Date.now();
    try { localStorage.removeItem(KEY); } catch (e) { }
    title = (document.title || 'Teams meeting').replace(/\s*\|\s*Microsoft Teams.*$/i, '').replace(/^\(\d+\)\s*/, '').trim() || 'Teams meeting';
  }

  function persist() {
    dirty = false; lastSaved = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify({ title: title, started: started, saved: lastSaved, entries: entries, people: people, notes: myNotes, actions: actions })); } catch (e) { }
  }

  /* Attendees: read Teams' People list whenever it is open; once, 3 minutes into the
     meeting, open it for a moment to read it, then close it again. */
  function addPerson(n) {
    n = (n || '').replace(/\s+/g, ' ').trim();
    if (n && n !== 'Unknown' && people.indexOf(n) < 0) { people.push(n); dirty = unsaved = true; }
  }
  function rosterNames() {
    var out = [];
    document.querySelectorAll(ROSTER + ' ' + ROSTER_ITEM + ',' + ROSTER_ITEM).forEach(function (it) {
      var n = it.querySelector(ROSTER_NAME);
      var name = n ? textOf(n) : '';
      if (!name) name = (it.getAttribute('aria-label') || '').split(',')[0];
      if (name) out.push(name);
    });
    return out;
  }
  function readPeople(force) {
    rosterNames().forEach(addPerson);
    entries.forEach(function (e) { if (!e.k) addPerson(e.a); });
    if (peopleTried || stopped || (!force && Date.now() - started < 3 * 60 * 1000)) return;
    peopleTried = true;
    if (document.querySelector(ROSTER)) return;
    var btn = document.querySelector(PEOPLE_BTN);
    if (!btn) return;
    btn.click();
    setTimeout(function () {
      rosterNames().forEach(addPerson);
      var b2 = document.querySelector(PEOPLE_BTN);
      if (b2 && document.querySelector(ROSTER)) b2.click();
      render();
    }, 2000);
  }

  function hm(ms) { return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function transcript() { return build(title, started, entries, people, myNotes, actions); }
  function build(t, st, ents, ppl, nts, acts) {
    var out = [t, 'Teams live captions, ' + new Date(st).toLocaleDateString() + ' ' + hm(st) +
               (ents.length ? ' to ' + hm(ents[ents.length - 1].at) : '')];
    var names = (ppl || []).slice();
    ents.forEach(function (e) { if (!e.k && e.a !== 'Unknown' && names.indexOf(e.a) < 0) names.push(e.a); });
    if (names.length) out.push('Attendees: ' + names.join(', '));
    out.push('');
    var hasNotes = (nts || '').trim() !== '', hasActs = acts && acts.some(function (a) { return (a.what || '').trim(); });
    if (hasNotes) out.push('MY NOTES', nts.trim(), '');
    if (hasActs) {
      out.push('ACTION ITEMS');
      acts.forEach(function (a) {
        if (!(a.what || '').trim()) return;
        out.push('- ' + (a.done ? '[done] ' : '') + '[' + ((a.who || '').trim() || 'Unassigned') + '] ' + a.what.trim() +
                 ((a.due || '').trim() ? ' - due ' + a.due.trim() : ''));
      });
      out.push('');
    }
    if ((hasNotes || hasActs) && ents.length) out.push('TRANSCRIPT', '');
    var cur = null;
    ents.forEach(function (e) {
      if (e.k) {
        if (cur) { out.push('[' + hm(cur.at) + '] ' + cur.a + ': ' + cur.t, ''); cur = null; }
        if (e.k === 'mark') out.push('★ MARKED AS IMPORTANT [' + hm(e.at) + ']', '');
        else out.push('[' + hm(e.at) + '] NOTE: ' + e.t, '');
        return;
      }
      if (cur && cur.a === e.a) { cur.t += ' ' + e.t; return; }
      if (cur) out.push('[' + hm(cur.at) + '] ' + cur.a + ': ' + cur.t, '');
      cur = { a: e.a, t: e.t, at: e.at };
    });
    if (cur) out.push('[' + hm(cur.at) + '] ' + cur.a + ': ' + cur.t);
    return out.join('\n');
  }

  /* ---- Small floating panel (built without innerHTML: Teams blocks it) ---- */
  function el(tag, css, text) { var x = document.createElement(tag); if (css) x.style.cssText = css; if (text) x.textContent = text; return x; }
  var btnCss = 'all:initial;font:600 12px Segoe UI,Arial,sans-serif;color:#fff;background:#3a3f45;border-radius:6px;padding:5px 9px;margin:6px 6px 0 0;cursor:pointer;';
  var box = el('div', 'all:initial;position:fixed;right:16px;bottom:96px;z-index:2147483647;background:#1f2328;color:#fff;' +
                      'font:13px Segoe UI,Arial,sans-serif;border-radius:10px;padding:10px 12px;box-shadow:0 4px 18px rgba(0,0,0,.35);min-width:210px;');
  var head = el('div', 'all:initial;display:block;font:700 13px Segoe UI,Arial,sans-serif;color:#fff;cursor:move;', '● LocoMeetings');
  var status = el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;margin-top:3px;max-width:240px;');
  var row = el('div', 'all:initial;display:block;');
  var bCopy = el('button', btnCss, 'Copy'), bSave = el('button', btnCss, 'Save .txt'),
      bPast = el('button', btnCss, 'Past'), bHide = el('button', btnCss, 'Hide'), bStop = el('button', btnCss, 'Stop'),
      bMark = el('button', btnCss + 'background:#7a5c00;', '★ Mark');
  var bNotes = el('button', btnCss + 'background:#1f5fa8;', '📝 Notes');
  [bNotes, bMark, bCopy, bSave, bPast, bHide, bStop].forEach(function (b) { row.appendChild(b); });
  var noteIn = el('input', 'all:initial;display:block;box-sizing:border-box;width:100%;margin-top:8px;padding:6px 8px;border-radius:6px;' +
                           'background:#2b3036;color:#fff;font:12px Segoe UI,Arial,sans-serif;border:1px solid #3a3f45;');
  noteIn.placeholder = 'Add a note… (Enter to save)';
  row.appendChild(noteIn);
  var past = el('div', 'all:initial;display:none;font:12px Segoe UI,Arial,sans-serif;color:#fff;margin-top:8px;max-height:260px;overflow:auto;');
  box.style.maxWidth = '320px';
  box.appendChild(head); box.appendChild(status); box.appendChild(row); box.appendChild(past);
  var dot = el('div', 'all:initial;position:fixed;right:16px;bottom:96px;z-index:2147483647;width:18px;height:18px;border-radius:9px;' +
                      'background:#c62828;cursor:pointer;display:none;box-shadow:0 2px 8px rgba(0,0,0,.4);');
  dot.title = 'LocoMeetings: click to show';
  /* Everything lives in one holder outside <body>, shown as a popover: Teams can redraw its page
     without removing it, and it stays above Teams' own top-layer windows and full screen. */
  var root = el('div', 'all:initial;position:fixed;left:0;top:0;width:0;height:0;overflow:visible;z-index:2147483647;');
  try { root.setAttribute('popover', 'manual'); } catch (e) { }
  root.appendChild(box); root.appendChild(dot);
  function raise(force) {
    // Chrome ignores clicks outside the full-screen element, so the holder moves inside it.
    var full = document.fullscreenElement;
    var home = full && !/^(VIDEO|IFRAME|IMG|CANVAS)$/.test(full.tagName) ? full : document.documentElement;
    var missing = root.parentNode !== home || !root.isConnected;
    if (missing) home.appendChild(root);
    if (!root.showPopover || !(missing || force)) return;
    try { if (root.matches(':popover-open')) root.hidePopover(); root.showPopover(); } catch (e) { /* older browser: z-index still applies */ }
  }
  function onFull() { raise(true); }
  document.addEventListener('fullscreenchange', onFull);

  function render() {
    var n = entries.length;
    if (stopped) status.textContent = 'Stopped. ' + (lastNote || n + ' lines kept.');
    else if (ccNote && Date.now() - lastFound > 3000) status.textContent = ccNote;
    else if (!n && lastNote) status.textContent = lastNote + ' Waiting for the next meeting…';
    else if (Date.now() - lastFound > 8000) status.textContent = n + ' lines. No captions on screen: turn on live captions (More › Language and speech › Show live captions) and keep this tab visible. ' + layoutCheck();
    else {
      var marks = 0, notes = 0;
      entries.forEach(function (e) { if (e.k === 'mark') marks++; else if (e.k === 'note') notes++; });
      status.textContent = 'Capturing… ' + (n - marks - notes) + ' lines' + (marks ? ' · ★ ' + marks : '') +
          (notes ? ' · ' + notes + ' note' + (notes > 1 ? 's' : '') : '') + (people.length ? ' · ' + people.length + ' people' : '') +
          (unsaved ? '' : ' (saved)');
    }
    head.textContent = (stopped ? '■ ' : '● ') + 'LocoMeetings';
    head.style.color = stopped ? '#c9ced4' : '#ff8a80';
    if (renderPanel) renderPanel();
  }
  function flash(msg) { status.textContent = msg; setTimeout(render, 2500); }

  bMark.onclick = function () {
    entries.push({ k: 'mark', a: '', t: '', at: Date.now() }); dirty = unsaved = true; persist();
    flash('★ Marked at ' + hm(Date.now()) + '.');
  };
  /* Keep Teams' keyboard shortcuts from grabbing what you type in the note box. */
  ['keydown', 'keyup', 'keypress'].forEach(function (ev) {
    noteIn.addEventListener(ev, function (e) {
      e.stopPropagation();
      if (ev === 'keydown' && e.key === 'Enter') {
        var t = noteIn.value.trim();
        if (t) { entries.push({ k: 'note', a: '', t: t, at: Date.now() }); dirty = unsaved = true; persist(); noteIn.value = ''; flash('Note saved.'); }
        e.preventDefault();
      }
    });
  });
  bCopy.onclick = function () {
    var txt = transcript();
    var done = function () { unsaved = false; flash('Copied ' + entries.length + ' lines. Paste into Claude for minutes.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt); done(); });
    } else { fallbackCopy(txt); done(); }
  };
  function fallbackCopy(txt) {
    var ta = el('textarea', 'position:fixed;left:-9999px;top:0;'); ta.value = txt; document.body.appendChild(ta);
    ta.select(); try { document.execCommand('copy'); } catch (e) { } ta.remove();
  }
  bSave.onclick = function () {
    if (!hasContent()) { flash('Nothing captured yet. Older meetings are under Past.'); return; }
    var name = fileName(title, started);
    download(name, transcript());
    archive(title, started, entries, people, myNotes, actions);
    unsaved = false; flash('Saved ' + name);
  };
  function closePast() { past.style.display = 'none'; bPast.textContent = 'Past'; if (pPast) pPast.textContent = 'Past'; }
  var pastQuery = '';
  bPast.onclick = function () {
    if (past.style.display === 'block') { closePast(); return; }
    pastQuery = ''; drawPast(); past.style.display = 'block'; bPast.textContent = 'Close past';
  };
  /* Past list: search box, then each meeting with Save .txt / Copy / Rename / Delete. */
  function drawPast() {
    while (past.firstChild) past.removeChild(past.firstChild);
    var top = el('div', 'all:initial;display:block;font:600 12px Segoe UI,Arial,sans-serif;color:#fff;margin-bottom:2px;');
    var closeBtn = el('button', btnCss + 'float:right;margin:0;', '✕ Close');
    closeBtn.onclick = closePast;
    top.appendChild(closeBtn);
    top.appendChild(el('span', 'all:initial;font:600 12px Segoe UI,Arial,sans-serif;color:#fff;line-height:26px;', 'Past meetings'));
    past.appendChild(top);
    var search = el('input', 'all:initial;display:block;box-sizing:border-box;width:100%;margin:4px 0 6px;padding:5px 8px;border-radius:6px;' +
                             'background:#2b3036;color:#fff;font:12px Segoe UI,Arial,sans-serif;border:1px solid #3a3f45;');
    search.placeholder = 'Search titles and text…';
    search.value = pastQuery;
    ['keydown', 'keyup', 'keypress'].forEach(function (ev) { search.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    past.appendChild(search);
    var list = el('div', 'all:initial;display:block;');
    past.appendChild(list);
    function fill() {
      while (list.firstChild) list.removeChild(list.firstChild);
      var q = pastQuery.toLowerCase().trim();
      var h = history();
      var shown = h.filter(function (m) { return !q || m.title.toLowerCase().indexOf(q) >= 0 || (m.text || '').toLowerCase().indexOf(q) >= 0; });
      if (!shown.length) list.appendChild(el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;',
          h.length ? 'No matches.' : 'No past meetings yet.'));
      shown.forEach(function (m) {
        var line = el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#fff;padding:5px 0;border-top:1px solid #3a3f45;');
        line.appendChild(el('div', 'all:initial;display:block;font:600 12px Segoe UI,Arial,sans-serif;color:#fff;', m.title));
        var info = new Date(m.started).toLocaleDateString() + ' ' + hm(m.started) + '  ·  ' + m.lines + ' lines';
        if (q && m.title.toLowerCase().indexOf(q) < 0) {
          var i = m.text.toLowerCase().indexOf(q);
          info += '  ·  …' + m.text.slice(Math.max(0, i - 30), i + q.length + 40).replace(/\s+/g, ' ') + '…';
        }
        line.appendChild(el('div', 'all:initial;display:block;font:11px Segoe UI,Arial,sans-serif;color:#c9ced4;', info));
        var dl = el('button', btnCss, 'Save .txt'), cp = el('button', btnCss, 'Copy'),
            rn = el('button', btnCss, 'Rename'), del = el('button', btnCss, 'Delete');
        dl.onclick = function () { download(fileName(m.title, m.started), m.text); };
        cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(m.text) : Promise.reject()).catch(function () { fallbackCopy(m.text); }); flash('Copied ' + m.title); };
        rn.onclick = function () {
          var t = prompt('New name for this meeting:', m.title);
          if (!t || !t.trim()) return;
          t = t.trim();
          var all = history();
          all.forEach(function (x) {
            if (x.started !== m.started) return;
            var nl = x.text.indexOf('\n');
            x.text = t + (nl >= 0 ? x.text.slice(nl) : '');
            x.title = t;
          });
          saveHistory(all); fill();
        };
        del.onclick = function () {
          if (!confirm('Delete "' + m.title + '" from Past? (Any .txt in Downloads is not affected.)')) return;
          saveHistory(history().filter(function (x) { return x.started !== m.started; })); fill();
        };
        [dl, cp, rn, del].forEach(function (x) { line.appendChild(x); });
        list.appendChild(line);
      });
      if (h.length && !q) {
        var clr = el('button', btnCss, 'Clear all');
        clr.onclick = function () { if (confirm('Delete all past meetings from LocoMeetings?')) { try { localStorage.removeItem(HIST); } catch (e) { } closePast(); } };
        list.appendChild(clr);
      }
    }
    search.oninput = function () { pastQuery = search.value; fill(); };
    fill();
  }
  bHide.onclick = function () { closePast(); box.style.display = 'none'; dot.style.display = 'block'; };
  dot.onclick = function () { show(); };
  bStop.onclick = function () {
    if (!stopped) {
      stopped = true; observer.disconnect(); clearInterval(timer);
      if (hasContent()) finishMeeting('Stopped');
      bStop.textContent = 'Close'; render(); return;
    }
    window.removeEventListener('beforeunload', warn);
    document.removeEventListener('fullscreenchange', onFull);
    root.remove(); window.__locoMeetings = null;
  };
  /* Bookmark clicked again: bring the box (or the open panel) back to the front, on screen. */
  function show() {
    raise(true);
    if (panel.style.display === 'flex') { flash('LocoMeetings is running.'); renderPanel(); return; }
    box.style.display = 'block'; dot.style.display = 'none';
    var r = box.getBoundingClientRect();
    if (r.right < 40 || r.bottom < 40 || r.left > innerWidth - 40 || r.top > innerHeight - 40) {
      box.style.left = box.style.top = 'auto'; box.style.right = '16px'; box.style.bottom = '96px';
    }
    flash('LocoMeetings is running.');
  }

  /* ---- Notes side panel: Notes, Actions, Transcript, People tabs plus the controls ---- */
  var inCss = 'all:initial;display:block;box-sizing:border-box;padding:6px 8px;border-radius:6px;background:#2b3036;color:#fff;' +
              'font:12px Segoe UI,Arial,sans-serif;border:1px solid #3a3f45;';
  var panel = el('div', 'all:initial;position:fixed;top:64px;bottom:84px;right:12px;width:380px;z-index:2147483647;background:#1f2328;color:#fff;' +
                        'font:13px Segoe UI,Arial,sans-serif;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.45);display:none;flex-direction:column;overflow:hidden;');
  var pHead = el('div', 'all:initial;display:flex;align-items:center;padding:10px 12px 2px;');
  var pTitle = el('span', 'all:initial;flex:1;font:700 14px Segoe UI,Arial,sans-serif;color:#fff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;');
  var pSide = el('button', btnCss + 'margin:0 6px 0 0;', '⇆'); pSide.title = 'Move the panel to the other side';
  var pHide = el('button', btnCss + 'margin:0;', '✕ Hide');
  pHead.appendChild(pTitle); pHead.appendChild(pSide); pHead.appendChild(pHide);
  var pStatus = el('div', 'all:initial;display:block;padding:2px 12px 0;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;');
  var pCtl = el('div', 'all:initial;display:block;padding:0 12px 8px;');
  var pMark = el('button', btnCss + 'background:#7a5c00;', '★ Mark'), pCopy = el('button', btnCss, 'Copy'),
      pSave = el('button', btnCss, 'Save .txt'), pPast = el('button', btnCss, 'Past'), pStop = el('button', btnCss, 'Stop');
  [pMark, pCopy, pSave, pPast, pStop].forEach(function (b) { pCtl.appendChild(b); });
  var pPastHolder = el('div', 'all:initial;display:block;padding:0 12px;');
  var tabBar = el('div', 'all:initial;display:flex;border-bottom:1px solid #3a3f45;padding:0 8px;');
  var body = el('div', 'all:initial;display:flex;flex-direction:column;flex:1;min-height:0;padding:10px 12px 12px;overflow:auto;');
  [pHead, pStatus, pCtl, pPastHolder, tabBar, body].forEach(function (x) { panel.appendChild(x); });
  root.appendChild(panel);
  ['keydown', 'keyup', 'keypress'].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }); });

  var pages = {}, tabBtns = {}, current = 'notes';
  [['notes', 'Notes'], ['actions', 'Actions'], ['transcript', 'Transcript'], ['people', 'People']].forEach(function (t) {
    var b = el('button', 'all:initial;cursor:pointer;padding:8px 10px;font:600 12px Segoe UI,Arial,sans-serif;color:#c9ced4;border-bottom:2px solid transparent;', t[1]);
    b.onclick = function () { showTab(t[0]); };
    tabBar.appendChild(b); tabBtns[t[0]] = b;
    var pg = el('div', 'all:initial;display:none;flex-direction:column;flex:1;min-height:0;font:12px Segoe UI,Arial,sans-serif;color:#fff;');
    body.appendChild(pg); pages[t[0]] = pg;
  });
  function showTab(name) {
    current = name;
    for (var k in pages) {
      pages[k].style.display = k === name ? 'flex' : 'none';
      tabBtns[k].style.color = k === name ? '#fff' : '#c9ced4';
      tabBtns[k].style.borderBottomColor = k === name ? '#4f9cf0' : 'transparent';
    }
    trSig = ''; peopleSig = '';
    renderPanel();
    if (name === 'notes') notesTa.focus();
  }

  /* Notes */
  var notesTa = el('textarea', inCss + 'flex:1;min-height:180px;width:100%;font:13px/1.45 Segoe UI,Arial,sans-serif;white-space:pre-wrap;overflow:auto;resize:none;padding:8px;');
  notesTa.placeholder = 'Your notes… They save as you type and go at the top of the .txt.';
  notesTa.value = myNotes;
  notesTa.oninput = function () { myNotes = notesTa.value; dirty = unsaved = true; };
  var nTools = el('div', 'all:initial;display:block;');
  var nTime = el('button', btnCss, '⏱ Time'), nBullet = el('button', btnCss, '• Bullet');
  nTime.onclick = function () { insertNote('[' + hm(Date.now()) + '] '); };
  nBullet.onclick = function () { insertNote((notesTa.value && !/\n$/.test(notesTa.value.slice(0, notesTa.selectionStart)) ? '\n' : '') + '- '); };
  nTools.appendChild(nTime); nTools.appendChild(nBullet);
  pages.notes.appendChild(notesTa); pages.notes.appendChild(nTools);
  function insertNote(text, atEnd) {
    var v = notesTa.value;
    var a = atEnd ? v.length : notesTa.selectionStart, b = atEnd ? v.length : notesTa.selectionEnd;
    notesTa.value = v.slice(0, a) + text + v.slice(b);
    var pos = a + text.length;
    notesTa.selectionStart = notesTa.selectionEnd = pos;
    notesTa.oninput();
  }

  /* Actions */
  var actList = el('div', 'all:initial;display:block;');
  var actAdd = el('button', btnCss + 'background:#1f5fa8;', '+ Add action item');
  pages.actions.appendChild(actList); pages.actions.appendChild(actAdd);
  function drawActions() {
    while (actList.firstChild) actList.removeChild(actList.firstChild);
    if (!actions.length) actList.appendChild(el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;padding:4px 0;',
        'No action items yet. They go under ACTION ITEMS at the top of the .txt.'));
    actions.forEach(function (a, i) {
      var card = el('div', 'all:initial;display:block;padding:8px 0;border-bottom:1px solid #3a3f45;');
      var r1 = el('div', 'all:initial;display:flex;align-items:center;');
      var done = el('input', 'all:initial;width:16px;height:16px;margin:0 8px 0 0;cursor:pointer;appearance:auto;');
      done.type = 'checkbox'; done.checked = !!a.done; done.title = 'Done';
      done.onchange = function () { a.done = done.checked; dirty = unsaved = true; };
      var what = el('input', inCss + 'flex:1;'); what.placeholder = 'What needs doing'; what.value = a.what || '';
      what.oninput = function () { a.what = what.value; dirty = unsaved = true; };
      r1.appendChild(done); r1.appendChild(what);
      var r2 = el('div', 'all:initial;display:flex;align-items:center;margin-top:6px;padding-left:24px;');
      var who = el('input', inCss + 'flex:1;margin-right:6px;'); who.placeholder = 'Who'; who.value = a.who || '';
      who.oninput = function () { a.who = who.value; dirty = unsaved = true; };
      var due = el('input', inCss + 'width:110px;margin-right:6px;'); due.placeholder = 'Due'; due.value = a.due || '';
      due.oninput = function () { a.due = due.value; dirty = unsaved = true; };
      var del = el('button', btnCss + 'margin:0;', '✕'); del.title = 'Remove';
      del.onclick = function () { actions.splice(i, 1); dirty = unsaved = true; drawActions(); };
      r2.appendChild(who); r2.appendChild(due); r2.appendChild(del);
      card.appendChild(r1); card.appendChild(r2);
      actList.appendChild(card);
    });
  }
  actAdd.onclick = function () {
    actions.push({ who: '', what: '', due: '', done: false }); dirty = unsaved = true; drawActions();
    var ins = actList.querySelectorAll('input[placeholder="What needs doing"]');
    if (ins.length) ins[ins.length - 1].focus();
  };
  drawActions();

  /* Transcript: live, newest at the bottom; click a line to put it in your notes. */
  var trHint = el('div', 'all:initial;display:block;font:11px Segoe UI,Arial,sans-serif;color:#c9ced4;margin-bottom:6px;',
                  'Click a line to add it to your notes.');
  var trList = el('div', 'all:initial;display:block;flex:1;min-height:0;overflow:auto;');
  pages.transcript.appendChild(trHint); pages.transcript.appendChild(trList);
  var trSig = '';
  function groups() {
    var out = [], cur = null;
    entries.forEach(function (e) {
      if (e.k) { if (cur) out.push(cur); cur = null; out.push({ k: e.k, t: e.t, at: e.at }); return; }
      if (cur && cur.a === e.a) { cur.t += ' ' + e.t; return; }
      if (cur) out.push(cur);
      cur = { a: e.a, t: e.t, at: e.at };
    });
    if (cur) out.push(cur);
    return out;
  }
  function drawTranscript() {
    var last = entries[entries.length - 1];
    var sig = entries.length + ':' + (last ? last.t.length : 0);
    if (sig === trSig) return;
    trSig = sig;
    var atBottom = trList.scrollTop + trList.clientHeight >= trList.scrollHeight - 40;
    while (trList.firstChild) trList.removeChild(trList.firstChild);
    var g = groups(), from = Math.max(0, g.length - 300);
    if (from > 0) trList.appendChild(el('div', 'all:initial;display:block;font:11px Segoe UI,Arial,sans-serif;color:#c9ced4;padding:4px 0;',
        'Earlier lines are in the saved .txt.'));
    if (!g.length) trList.appendChild(el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;', 'Nothing captured yet.'));
    g.slice(from).forEach(function (x) {
      var line = el('div', 'all:initial;display:block;padding:5px 6px;border-radius:6px;cursor:pointer;font:12px/1.4 Segoe UI,Arial,sans-serif;color:#fff;');
      if (x.k === 'mark') { line.textContent = '★ Marked as important [' + hm(x.at) + ']'; line.style.color = '#ffd166'; }
      else if (x.k === 'note') { line.textContent = '[' + hm(x.at) + '] NOTE: ' + x.t; line.style.color = '#9ecbff'; }
      else {
        line.appendChild(el('span', 'all:initial;font:600 12px Segoe UI,Arial,sans-serif;color:#9ecbff;', x.a + ' '));
        line.appendChild(el('span', 'all:initial;font:11px Segoe UI,Arial,sans-serif;color:#c9ced4;', hm(x.at)));
        line.appendChild(el('div', 'all:initial;display:block;font:12px/1.4 Segoe UI,Arial,sans-serif;color:#fff;', x.t));
        line.onclick = function () {
          insertNote((notesTa.value && !/\n$/.test(notesTa.value) ? '\n' : '') + '> [' + hm(x.at) + '] ' + x.a + ': ' + x.t + '\n', true);
          flash('Added to your notes.');
        };
      }
      line.onmouseenter = function () { line.style.background = '#2b3036'; };
      line.onmouseleave = function () { line.style.background = 'transparent'; };
      trList.appendChild(line);
    });
    if (atBottom) trList.scrollTop = trList.scrollHeight;
  }

  /* People and marks */
  var peopleList = el('div', 'all:initial;display:block;');
  var peopleBtn = el('button', btnCss, '↻ Read Teams People list');
  peopleBtn.onclick = function () { peopleTried = false; readPeople(true); flash('Reading the People list…'); };
  var marksHead = el('div', 'all:initial;display:block;font:700 12px Segoe UI,Arial,sans-serif;color:#fff;margin-top:14px;', 'Marked moments');
  var marksList = el('div', 'all:initial;display:block;');
  pages.people.appendChild(el('div', 'all:initial;display:block;font:700 12px Segoe UI,Arial,sans-serif;color:#fff;', 'Attendees'));
  [peopleList, peopleBtn, marksHead, marksList].forEach(function (x) { pages.people.appendChild(x); });
  var peopleSig = '';
  function drawPeople() {
    var names = people.slice();
    entries.forEach(function (e) { if (!e.k && e.a !== 'Unknown' && names.indexOf(e.a) < 0) names.push(e.a); });
    var marks = [];
    entries.forEach(function (e, i) {
      if (e.k !== 'mark') return;
      var before = null;
      for (var j = i - 1; j >= 0; j--) if (!entries[j].k) { before = entries[j]; break; }
      marks.push({ at: e.at, ctx: before ? before.a + ': ' + before.t : '' });
    });
    var sig = names.join('|') + '#' + marks.length;
    if (sig === peopleSig) return;
    peopleSig = sig;
    while (peopleList.firstChild) peopleList.removeChild(peopleList.firstChild);
    while (marksList.firstChild) marksList.removeChild(marksList.firstChild);
    if (!names.length) peopleList.appendChild(el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;padding:4px 0;',
        'No one yet. Names come from Teams\' People list (read 3 minutes in) and from whoever speaks.'));
    names.forEach(function (n) { peopleList.appendChild(el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#fff;padding:3px 0;', '• ' + n)); });
    if (!marks.length) marksList.appendChild(el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;padding:4px 0;', 'No ★ marks yet.'));
    marks.forEach(function (m) {
      var d = el('div', 'all:initial;display:block;font:12px/1.4 Segoe UI,Arial,sans-serif;color:#ffd166;padding:4px 0;', '★ ' + hm(m.at));
      if (m.ctx) d.appendChild(el('div', 'all:initial;display:block;font:11px/1.4 Segoe UI,Arial,sans-serif;color:#c9ced4;', m.ctx.slice(0, 160)));
      marksList.appendChild(d);
    });
  }

  function renderPanel() {
    if (!panel || panel.style.display === 'none') return;
    pTitle.textContent = title;
    pStatus.textContent = status.textContent;
    pStop.textContent = bStop.textContent;
    if (current === 'transcript') drawTranscript();
    if (current === 'people') drawPeople();
  }
  function openPanel() {
    panel.style.display = 'flex'; box.style.display = 'none'; dot.style.display = 'none';
    notesTa.value = myNotes; drawActions(); showTab(current);
  }
  function hidePanel() {
    closePast(); box.appendChild(past);
    panel.style.display = 'none'; box.style.display = 'block';
  }
  bNotes.onclick = openPanel;
  pHide.onclick = hidePanel;
  pSide.onclick = function () {
    var right = panel.style.left === '' || panel.style.left === 'auto';
    panel.style.left = right ? '12px' : 'auto'; panel.style.right = right ? 'auto' : '12px';
  };
  pMark.onclick = function () { bMark.onclick(); };
  pCopy.onclick = function () { bCopy.onclick(); };
  pSave.onclick = function () { bSave.onclick(); };
  pStop.onclick = function () { bStop.onclick(); renderPanel(); };
  pPast.onclick = function () { pPastHolder.appendChild(past); bPast.onclick(); pPast.textContent = past.style.display === 'block' ? 'Close past' : 'Past'; };

  /* Drag the panel by its title. */
  head.onmousedown = function (ev) {
    var r = box.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    function mv(e) { box.style.left = (e.clientX - dx) + 'px'; box.style.top = (e.clientY - dy) + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto'; }
    function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); ev.preventDefault();
  };

  function warn(e) { if (unsaved && hasContent()) { persist(); e.preventDefault(); e.returnValue = ''; } }
  window.addEventListener('beforeunload', warn);

  /* Watch for caption changes as they happen; the timer is a backup. */
  var pending = false;
  var observer = new MutationObserver(function () {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; scan(); }, 250);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  var timer = setInterval(scan, 1500);
  window.__locoMeetings = { show: show, scan: scan, transcript: transcript, entries: function () { return entries; },
                            openPanel: openPanel, actions: function () { return actions; }, version: VERSION };
  raise(true);
  scan();
  }
})();
