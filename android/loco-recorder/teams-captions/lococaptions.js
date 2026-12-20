/* LocoCaptions: saves Microsoft Teams live captions (Teams on the web) with speaker names.
 * Runs as a bookmarklet; index.html turns this file's text into the bookmark.
 * Reads only the captions shown on your screen; nothing leaves the browser.
 * Teams page structure (Dec 2026): each caption row is .fui-ChatMessageCompact with
 * [data-tid="author"] and [data-tid="closed-caption-text"]; Teams rewrites the newest
 * row as it hears more, and reuses rows as the list scrolls. */
(function () {
  if (window.__locoCaptions) { window.__locoCaptions.show(); return; }
  var KEY = 'locoCaptions.session';
  var entries = [];               // {a: speaker, t: text, at: ms}
  var map = new WeakMap();        // caption row element -> index in entries
  var started = Date.now();
  var title = (document.title || 'Teams meeting').replace(/\s*\|\s*Microsoft Teams.*$/i, '').replace(/^\(\d+\)\s*/, '').trim() || 'Teams meeting';
  var dirty = false, unsaved = false, stopped = false, lastFound = 0, lastSaved = 0;

  try {
    var prev = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (prev && prev.entries && prev.entries.length && Date.now() - prev.saved < 4 * 3600 * 1000 &&
        confirm('LocoCaptions: carry on with the capture from ' + new Date(prev.started).toLocaleTimeString() +
                ' (' + prev.entries.length + ' lines)?\nCancel starts a new one.')) {
      entries = prev.entries; started = prev.started; title = prev.title || title; unsaved = true;
    }
  } catch (e) { /* storage blocked: capture still works */ }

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
    if (dirty && now - lastSaved > 5000) persist();
    render();
  }

  function persist() {
    dirty = false; lastSaved = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify({ title: title, started: started, saved: lastSaved, entries: entries })); } catch (e) { }
  }

  function hm(ms) { return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function transcript() {
    var out = [title, 'Teams live captions, ' + new Date(started).toLocaleDateString() + ' ' + hm(started) +
               (entries.length ? ' to ' + hm(entries[entries.length - 1].at) : ''), ''];
    var cur = null;
    entries.forEach(function (e) {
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
  var head = el('div', 'all:initial;display:block;font:700 13px Segoe UI,Arial,sans-serif;color:#fff;cursor:move;', '● LocoCaptions');
  var status = el('div', 'all:initial;display:block;font:12px Segoe UI,Arial,sans-serif;color:#c9ced4;margin-top:3px;max-width:240px;');
  var row = el('div', 'all:initial;display:block;');
  var bCopy = el('button', btnCss, 'Copy'), bSave = el('button', btnCss, 'Save .txt'),
      bHide = el('button', btnCss, 'Hide'), bStop = el('button', btnCss, 'Stop');
  [bCopy, bSave, bHide, bStop].forEach(function (b) { row.appendChild(b); });
  box.appendChild(head); box.appendChild(status); box.appendChild(row);
  var dot = el('div', 'all:initial;position:fixed;right:16px;bottom:96px;z-index:2147483647;width:18px;height:18px;border-radius:9px;' +
                      'background:#c62828;cursor:pointer;display:none;box-shadow:0 2px 8px rgba(0,0,0,.4);');
  dot.title = 'LocoCaptions: click to show';
  document.body.appendChild(box); document.body.appendChild(dot);

  function render() {
    var n = entries.length;
    if (stopped) status.textContent = 'Stopped. ' + n + ' lines kept — Copy or Save them.';
    else if (Date.now() - lastFound > 8000) status.textContent = n + ' lines. No captions on screen: turn on live captions (More › Language and speech › Show live captions) and keep this tab visible.';
    else status.textContent = 'Capturing… ' + n + ' lines' + (unsaved ? '' : ' (saved)');
    head.textContent = (stopped ? '■ ' : '● ') + 'LocoCaptions';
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
    var name = (title.replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Teams meeting') +
               ' ' + new Date(started).toISOString().slice(0, 10) + '.txt';
    var url = URL.createObjectURL(new Blob([transcript()], { type: 'text/plain;charset=utf-8' }));
    var a = el('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    unsaved = false; flash('Saved ' + name);
  };
  bHide.onclick = function () { box.style.display = 'none'; dot.style.display = 'block'; };
  dot.onclick = function () { show(); };
  bStop.onclick = function () {
    if (!stopped) {
      stopped = true; persist(); observer.disconnect(); clearInterval(timer);
      bStop.textContent = 'Close'; render(); return;
    }
    if (unsaved && entries.length && !confirm('Close LocoCaptions? You haven\'t copied or saved the latest lines.')) return;
    try { localStorage.removeItem(KEY); } catch (e) { }
    window.removeEventListener('beforeunload', warn);
    box.remove(); dot.remove(); window.__locoCaptions = null;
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
  window.__locoCaptions = { show: show, scan: scan, transcript: transcript, entries: function () { return entries; } };
  scan();
})();
