/* LocoMeetings (formerly LocoCaptions): saves Microsoft Teams live captions (Teams on the web) with speaker names.
 * Runs as a bookmarklet; index.html turns this file's text into the bookmark.
 * Reads only the captions shown on your screen; nothing leaves the browser.
 * Teams page structure (Dec 2026): each caption row is .fui-ChatMessageCompact with
 * [data-tid="author"] and [data-tid="closed-caption-text"]; Teams rewrites the newest
 * row as it hears more, and reuses rows as the list scrolls. */
(function () {
  if (window.__locoMeetings) { window.__locoMeetings.show(); return; }
  // Storage keys keep the old name so existing captures and Past carry over.
  var KEY = 'locoCaptions.session';
  var HIST = 'locoCaptions.history';   // past meetings, newest first
  var HIST_MAX = 40;
  var LEAVE = "button[data-tid='hangup-main-btn'],button[data-tid='hangup-leave-button'],button[data-tid='hangup-end-meeting-button']," +
              "button[data-tid='hangup-button'],button[data-tid='anon-hangup-button'],#hangup-button";
  var entries = [];               // {a: speaker, t: text, at: ms}; marks {k:'mark', at}; notes {k:'note', t, at}
  var people = [];                // attendee names (People list + speakers)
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
    if (prev && prev.entries && prev.entries.length && Date.now() - prev.saved < 4 * 3600 * 1000 &&
        confirm('LocoMeetings: carry on with the capture from ' + new Date(prev.started).toLocaleTimeString() +
                ' (' + prev.entries.length + ' lines)?\nCancel starts a new one (the old one stays under Past).')) {
      entries = prev.entries; started = prev.started; title = prev.title || title; people = prev.people || []; unsaved = true;
    } else if (prev && prev.entries && prev.entries.length) {
      archive(prev.title, prev.started, prev.entries, prev.people || []);
      localStorage.removeItem(KEY);
    }
  } catch (e) { /* storage blocked: capture still works */ }

  function history() { try { return JSON.parse(localStorage.getItem(HIST) || '[]'); } catch (e) { return []; } }
  /* Keeps a finished capture under Past (newest first; same meeting start replaces the old copy). */
  function archive(t, st, ents, ppl) {
    if (!ents || !ents.length) return;
    var h = history().filter(function (x) { return x.started !== st; });
    h.unshift({ title: t, started: st, lines: ents.length, text: build(t, st, ents, ppl) });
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
  function autoCaptions() {
    if (ccBusy || stopped || ccTries >= 2 || !inMeeting(document) || captionsShowing()) return;
    ccBusy = true; ccTries++; ccNote = 'Turning on captions…'; render();
    var more = document.querySelector(MORE);
    var openMenu = function () { return more && !document.querySelector(MORE_OPEN) ? (more.click(), wait(700)) : wait(0); };
    var closeMenu = function () { var m = document.querySelector(MORE_OPEN); if (m) m.click(); };
    openMenu().then(function () {
      var t = document.querySelector(CC_TOGGLE);
      if (t) {
        var on = t.getAttribute('data-tid') === 'closed-captions-button-on' || t.getAttribute('aria-checked') === 'true' || t.getAttribute('aria-pressed') === 'true';
        if (!on) t.click();
        return wait(700);
      }
      var lang = document.querySelector(LANG_MENU);
      if (!lang) return wait(0);
      lang.click();
      return wait(700).then(function () { var b = document.querySelector(CC_TURN_ON); if (b) b.click(); return wait(700); });
    }).then(function () {
      closeMenu();
      return wait(2500);
    }).then(function () {
      ccBusy = false;
      ccNote = captionsShowing() ? '' : (ccTries >= 2 ? 'Couldn\'t turn on captions by itself. Turn them on: More › Language and speech › Show live captions.' : '');
      if (!captionsShowing() && ccTries < 2) setTimeout(autoCaptions, 3000);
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

  function scan() {
    if (stopped) return;
    var now = Date.now(), found = 0;
    docs().forEach(function (doc) {
      var rows = doc.querySelectorAll('.fui-ChatMessageCompact');
      for (var r = 0; r < rows.length; r++) {
        var el = rows[r];
        var tEl = el.querySelector('[data-tid="closed-caption-text"]');
        if (!tEl) continue;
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
    } else if (inMeetingSeen && entries.length) {
      if (!outSince) outSince = now;
      else if (now - outSince > 4000) finishMeeting('Meeting ended');
    }
    if (dirty && now - lastSaved > 5000) persist();
    render();
  }

  /* Meeting over (or Stop): download the .txt, keep it under Past, start fresh for the next meeting. */
  function finishMeeting(why) {
    var name = fileName(title, started);
    archive(title, started, entries, people);
    if (unsaved) download(name, transcript());
    lastNote = why + ': saved ' + name + ' to Downloads (also under Past).';
    entries = []; map = new WeakMap(); unsaved = false; dirty = false; inMeetingSeen = false; outSince = 0; ccTries = 0; ccNote = '';
    people = []; peopleTried = false;
    started = Date.now();
    try { localStorage.removeItem(KEY); } catch (e) { }
    title = (document.title || 'Teams meeting').replace(/\s*\|\s*Microsoft Teams.*$/i, '').replace(/^\(\d+\)\s*/, '').trim() || 'Teams meeting';
  }

  function persist() {
    dirty = false; lastSaved = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify({ title: title, started: started, saved: lastSaved, entries: entries, people: people })); } catch (e) { }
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
  function transcript() { return build(title, started, entries, people); }
  function build(t, st, ents, ppl) {
    var out = [t, 'Teams live captions, ' + new Date(st).toLocaleDateString() + ' ' + hm(st) +
               (ents.length ? ' to ' + hm(ents[ents.length - 1].at) : '')];
    var names = (ppl || []).slice();
    ents.forEach(function (e) { if (!e.k && e.a !== 'Unknown' && names.indexOf(e.a) < 0) names.push(e.a); });
    if (names.length) out.push('Attendees: ' + names.join(', '));
    out.push('');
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
  [bMark, bCopy, bSave, bPast, bHide, bStop].forEach(function (b) { row.appendChild(b); });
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
  document.body.appendChild(box); document.body.appendChild(dot);

  function render() {
    var n = entries.length;
    if (stopped) status.textContent = 'Stopped. ' + (lastNote || n + ' lines kept.');
    else if (ccNote && Date.now() - lastFound > 3000) status.textContent = ccNote;
    else if (!n && lastNote) status.textContent = lastNote + ' Waiting for the next meeting…';
    else if (Date.now() - lastFound > 8000) status.textContent = n + ' lines. No captions on screen: turn on live captions (More › Language and speech › Show live captions) and keep this tab visible.';
    else {
      var marks = 0, notes = 0;
      entries.forEach(function (e) { if (e.k === 'mark') marks++; else if (e.k === 'note') notes++; });
      status.textContent = 'Capturing… ' + (n - marks - notes) + ' lines' + (marks ? ' · ★ ' + marks : '') +
          (notes ? ' · ' + notes + ' note' + (notes > 1 ? 's' : '') : '') + (people.length ? ' · ' + people.length + ' people' : '') +
          (unsaved ? '' : ' (saved)');
    }
    head.textContent = (stopped ? '■ ' : '● ') + 'LocoMeetings';
    head.style.color = stopped ? '#c9ced4' : '#ff8a80';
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
    if (!entries.length) { flash('Nothing captured yet. Older meetings are under Past.'); return; }
    var name = fileName(title, started);
    download(name, transcript());
    archive(title, started, entries, people);
    unsaved = false; flash('Saved ' + name);
  };
  function closePast() { past.style.display = 'none'; bPast.textContent = 'Past'; }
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
      if (entries.length) finishMeeting('Stopped');
      bStop.textContent = 'Close'; render(); return;
    }
    window.removeEventListener('beforeunload', warn);
    box.remove(); dot.remove(); window.__locoMeetings = null;
  };
  function show() { box.style.display = 'block'; dot.style.display = 'none'; }

  /* Drag the panel by its title. */
  head.onmousedown = function (ev) {
    var r = box.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    function mv(e) { box.style.left = (e.clientX - dx) + 'px'; box.style.top = (e.clientY - dy) + 'px'; box.style.right = 'auto'; box.style.bottom = 'auto'; }
    function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); ev.preventDefault();
  };

  function warn(e) { if (unsaved && entries.length) { persist(); e.preventDefault(); e.returnValue = ''; } }
  window.addEventListener('beforeunload', warn);

  /* Watch for caption changes as they happen; the timer is a backup. */
  var pending = false;
  var observer = new MutationObserver(function () {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; scan(); }, 250);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  var timer = setInterval(scan, 1500);
  window.__locoMeetings = { show: show, scan: scan, transcript: transcript, entries: function () { return entries; } };
  scan();
})();
