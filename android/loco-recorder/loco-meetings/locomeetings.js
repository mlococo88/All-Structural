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
  var entries = [];               // {a: speaker, t: text, at: ms}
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
      entries = prev.entries; started = prev.started; title = prev.title || title; unsaved = true;
    } else if (prev && prev.entries && prev.entries.length) {
      archive(prev.title, prev.started, prev.entries);
      localStorage.removeItem(KEY);
    }
  } catch (e) { /* storage blocked: capture still works */ }

  function history() { try { return JSON.parse(localStorage.getItem(HIST) || '[]'); } catch (e) { return []; } }
  /* Keeps a finished capture under Past (newest first; same meeting start replaces the old copy). */
  function archive(t, st, ents) {
    if (!ents || !ents.length) return;
    var h = history().filter(function (x) { return x.started !== st; });
    h.unshift({ title: t, started: st, lines: ents.length, text: build(t, st, ents) });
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
        if (i !== undefined && entries[i] && entries[i].a === author && related(entries[i].t, text)) {
          if (entries[i].t !== text) { entries[i].t = text; dirty = unsaved = true; }
          continue;
        }
        var hit = -1;
        for (var j = entries.length - 1; j >= Math.max(0, entries.length - 40); j--) {
          var e = entries[j];
          if (e.a === author && (e.t === text || related(e.t, text))) { hit = j; break; }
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
    if (inCall) { inMeetingSeen = true; outSince = 0; }
    if (inCall && !found && !captionsShowing()) autoCaptions();
    else if (inMeetingSeen && entries.length) {
      if (!outSince) outSince = now;
      else if (now - outSince > 4000) finishMeeting('Meeting ended');
    }
    if (dirty && now - lastSaved > 5000) persist();
    render();
  }

  /* Meeting over (or Stop): download the .txt, keep it under Past, start fresh for the next meeting. */
  function finishMeeting(why) {
    var name = fileName(title, started);
    archive(title, started, entries);
    if (unsaved) download(name, transcript());
    lastNote = why + ': saved ' + name + ' to Downloads (also under Past).';
    entries = []; map = new WeakMap(); unsaved = false; dirty = false; inMeetingSeen = false; outSince = 0; ccTries = 0; ccNote = '';
    started = Date.now();
    try { localStorage.removeItem(KEY); } catch (e) { }
    title = (document.title || 'Teams meeting').replace(/\s*\|\s*Microsoft Teams.*$/i, '').replace(/^\(\d+\)\s*/, '').trim() || 'Teams meeting';
  }

  function persist() {
    dirty = false; lastSaved = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify({ title: title, started: started, saved: lastSaved, entries: entries })); } catch (e) { }
  }

  function hm(ms) { return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function transcript() { return build(title, started, entries); }
  function build(t, st, ents) {
    var out = [t, 'Teams live captions, ' + new Date(st).toLocaleDateString() + ' ' + hm(st) +
               (ents.length ? ' to ' + hm(ents[ents.length - 1].at) : ''), ''];
    var cur = null;
    ents.forEach(function (e) {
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
      bPast = el('button', btnCss, 'Past'), bHide = el('button', btnCss, 'Hide'), bStop = el('button', btnCss, 'Stop');
  [bCopy, bSave, bPast, bHide, bStop].forEach(function (b) { row.appendChild(b); });
  var past = el('div', 'all:initial;display:none;font:12px Segoe UI,Arial,sans-serif;color:#fff;margin-top:8px;max-height:260px;overflow:auto;');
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
    else status.textContent = 'Capturing… ' + n + ' lines' + (unsaved ? '' : ' (saved)');
    head.textContent = (stopped ? '■ ' : '● ') + 'LocoMeetings';
    head.style.color = stopped ? '#c9ced4' : '#ff8a80';
  }
  function flash(msg) { status.textContent = msg; setTimeout(render, 2500); }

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
    archive(title, started, entries);
    unsaved = false; flash('Saved ' + name);
  };
  function closePast() { past.style.display = 'none'; bPast.textContent = 'Past'; }
  bPast.onclick = function () {
    if (past.style.display === 'block') { closePast(); return; }
    while (past.firstChild) past.removeChild(past.firstChild);
    var top = el('div', 'all:initial;display:block;font:600 12px Segoe UI,Arial,sans-serif;color:#fff;margin-bottom:2px;');
    var closeBtn = el('button', btnCss + 'float:right;margin:0;', '✕ Close');
    closeBtn.onclick = closePast;
    top.appendChild(closeBtn);
    top.appendChild(el('span', 'all:initial;font:600 12px Segoe UI,Arial,sans-serif;color:#fff;line-height:26px;', 'Past meetings'));
    past.appendChild(top);
    var h = history();
    if (!h.length) past.appendChild(el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;', 'No past meetings yet.'));
    h.forEach(function (m) {
      var line = el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#fff;padding:5px 0;border-top:1px solid #3a3f45;');
      line.appendChild(el('div', 'all:initial;display:block;font:600 12px Segoe UI,Arial,sans-serif;color:#fff;', m.title));
      line.appendChild(el('div', 'all:initial;display:block;font:11px Segoe UI,Arial,sans-serif;color:#c9ced4;',
          new Date(m.started).toLocaleDateString() + ' ' + hm(m.started) + '  ·  ' + m.lines + ' lines'));
      var dl = el('button', btnCss, 'Save .txt'), cp = el('button', btnCss, 'Copy');
      dl.onclick = function () { download(fileName(m.title, m.started), m.text); };
      cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(m.text) : Promise.reject()).catch(function () { fallbackCopy(m.text); }); flash('Copied ' + m.title); };
      line.appendChild(dl); line.appendChild(cp);
      past.appendChild(line);
    });
    if (h.length) {
      var clr = el('button', btnCss, 'Clear past');
      clr.onclick = function () { if (confirm('Delete all past meetings from LocoMeetings?')) { try { localStorage.removeItem(HIST); } catch (e) { } closePast(); } };
      past.appendChild(clr);
    }
    past.style.display = 'block';
    bPast.textContent = 'Close past';
  };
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
