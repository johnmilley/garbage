// The playground. Each <section class="play"> in a lesson holds its code in <script type="text/plain"> blocks:
//   class="html" / "css" / "js"     the editors, with the code they start with
//   class="solution html" (etc.)    a solution for that editor
//   class="given css" / "given js"  code that is already set up (data-base adds BASE below)
//   class="checks"                  an array of [what to do, t => true or false]; t has the helpers in harness()
// and these on the section: data-tab (editor open first), data-tweak (sliders for the CSS), data-dark (dark mode button),
// data-date (pretend today is...), data-store (a button to close and reopen the page, to see what was remembered),
// data-check-saved (what is already in localStorage when the checks run), data-tall (a taller result).
(() => {
const BASE = `
:root {
  --page: #eaf1f5;
  --card: #ffffff;
  --text: #10263a;
  --muted: #4f6675;
  --line: #cfdde5;
  --accent: #0a5c8f;
  --fibres: #d9b382;
  --fibres-text: #4a3218;
  --containers: #5fb4d6;
  --containers-text: #06293a;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 16px;
  background: var(--page);
  color: var(--text);
  font: 16px/1.4 system-ui, sans-serif;
}

.card {
  max-width: 360px;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
}

h1 {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: 15px;
  font-weight: 600;
  text-transform: uppercase;
}

h2 {
  margin: 16px 0 8px;
  font-size: 16px;
}

.when {
  margin: 0;
  font-size: 34px;
  font-weight: 700;
  line-height: 1.1;
}

.date {
  margin: 4px 0 12px;
  color: var(--muted);
}

.chip {
  display: inline-block;
  padding: 8px 16px;
  border: 1px solid var(--line);
  font-size: 20px;
  font-weight: 600;
}

.fibres {
  background: var(--fibres);
  color: var(--fibres-text);
}

.containers {
  background: var(--containers);
  color: var(--containers-text);
}

.grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  text-align: center;
}

.cell {
  display: grid;
  place-items: center;
  aspect-ratio: 1.2;
  font-size: 14px;
}

.today {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

button {
  padding: 6px 12px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--accent);
  font: inherit;
  cursor: pointer;
}

input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--text);
  font: inherit;
}`.trim();

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('students.' + k)); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem('students.' + k) : localStorage.setItem('students.' + k, JSON.stringify(v)); } catch {} },
};
const mk = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k.includes('-') ? e.setAttribute(k, v) : e[k] = v; e.append(...kids); return e; };
const dedent = t => { const l = t.replace(/^\n/, '').trimEnd().split('\n'), n = Math.min(...l.filter(x => x.trim()).map(x => x.match(/^ */)[0].length)); return l.map(x => x.slice(n)).join('\n'); };
const embed = v => JSON.stringify(v ?? null).replace(/</g, '\\u003c');
const NAMES = { html: 'HTML', css: 'CSS', js: 'JavaScript' };

// ---- colours in the editor ----
const TOKENS = {
  js: [/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b(const|let|function|return|if|else|for|while|of|in|new|true|false|null|undefined|async|await|try|catch|throw)\b|\b(\d+(?:\.\d+)?)\b/g, 'cskn'],
  css: [/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|(@[\w-]+)|(#[0-9a-f]{3,8}\b|-?\b\d*\.?\d+(?:px|em|rem|fr|vh|vw|%|s)?)|([\w-]+)(?=\s*:)/gi, 'csknp'],
  html: [/(<!--[\s\S]*?-->)|("[^"]*")|(<\/?[\w-]+|\/?>)|([\w-]+)(?==")/g, 'cskp'],
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function paint(code, lang) {
  const [re, kinds] = TOKENS[lang];
  let out = '', at = 0;
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(at, m.index)) + `<span class="${kinds[m.slice(1).findIndex(x => x !== undefined)]}">${esc(m[0])}</span>`;
    at = m.index + m[0].length;
  }
  return out + esc(code.slice(at));
}

// Put a counter in every loop, so one that never ends gives an error instead of freezing the page.
function guardLoops(js) {
  const bare = js.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, m => m.replace(/[^\n]/g, ' '));
  const spots = [];
  for (const m of bare.matchAll(/\b(?:for|while)\s*\(/g)) {
    let i = m.index + m[0].length, depth = 1;
    while (i < bare.length && depth) { if (bare[i] === '(') depth++; if (bare[i] === ')') depth--; i++; }
    while (/\s/.test(bare[i])) i++;
    if (bare[i] === '{') spots.push(i + 1);
  }
  for (const i of spots.reverse()) js = js.slice(0, i) + '__loop();' + js.slice(i);
  return js;
}

// ---- runs inside the preview ----
function harness(o) {
  const send = (type, data) => parent.postMessage({ type, data }, '*');
  const show = v => typeof v === 'string' ? v : v instanceof Element ? `<${v.tagName.toLowerCase()}>` : v instanceof Date || v instanceof Error || typeof v === 'function' || v === undefined ? String(v)
    : v instanceof Map || v instanceof Set ? JSON.stringify([...v]) : (() => { try { return JSON.stringify(v); } catch { return String(v); } })();
  for (const k of ['log', 'warn', 'error']) console[k] = (...a) => send('log', a.map(show).join(' '));
  addEventListener('error', e => send('error', { text: e.message, line: e.lineno - o.offset }));
  addEventListener('unhandledrejection', e => send('error', { text: String(e.reason) }));
  addEventListener('click', e => { if (e.target.closest?.('a[href]')) e.preventDefault(); });
  addEventListener('message', e => { if (e.source === parent && 'css' in e.data) document.getElementById('student-css').textContent = e.data.css; });

  let turns = 0;
  window.__loop = () => {
    if (!turns) setTimeout(() => { turns = 0; });
    if (++turns > 100000) throw new Error('This loop never stops. Check the condition that should end it.');
  };
  if (o.date) {
    const Real = Date, now = new Real(o.date + 'T12:00:00').getTime();
    window.Date = class Date extends Real { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } };
  }
  // The preview is walled off from the browser's real storage, so it gets a stand-in.
  const kept = { ...o.kept }, changed = () => send('kept', { ...kept });
  Object.defineProperty(window, 'localStorage', { value: {
    getItem: k => k in kept ? kept[k] : null,
    setItem(k, v) { kept[k] = String(v); changed(); },
    removeItem(k) { delete kept[k]; changed(); },
    clear() { for (const k in kept) delete kept[k]; changed(); },
  } });

  if (!o.checks) return;
  const find = x => typeof x === 'string' ? document.querySelector(x) : x;
  const light = c => { const [r, g, b] = c.match(/[\d.]+/g).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const t = {
    el: find,
    all: s => [...document.querySelectorAll(s)],
    text: x => find(x).textContent.trim().replace(/\s+/g, ' '),
    css: (x, prop) => getComputedStyle(find(x))[prop],
    box: x => find(x).getBoundingClientRect(),
    click: x => find(x).click(),
    type(x, v) { find(x).value = v; find(x).dispatchEvent(new Event('input', { bubbles: true })); },
    wait: ms => new Promise(r => setTimeout(r, ms)),
    contrast(x) {  // how well the lettering stands out from what is behind it, 1 to 21
      let e = find(x);
      const ink = light(getComputedStyle(e).color);
      while (e && /^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(e).backgroundColor)) e = e.parentElement;
      const back = e ? light(getComputedStyle(e).backgroundColor) : 1;
      return (Math.max(ink, back) + .05) / (Math.min(ink, back) + .05);
    },
    dark(fn) {  // run fn as if the phone were in dark mode
      const rules = [...document.styleSheets].flatMap(s => [...s.cssRules]).filter(r => r.media && r.media.mediaText.includes('99999'));
      const was = rules.map(r => r.media.mediaText);
      rules.forEach(r => { r.media.mediaText = 'all'; });
      try { return fn(); } finally { rules.forEach((r, i) => { r.media.mediaText = was[i]; }); }
    },
  };
  addEventListener('load', async () => {
    const out = [];
    for (const [, test] of new Function('return ' + o.checks)()) {
      let ok = false;
      try { ok = await Promise.race([test(t), t.wait(2000)]) === true; } catch {}
      out.push(ok);
    }
    send('checks', out);
  });
}

const themed = (css, dark) => css.replace(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/g, dark ? '(min-width: 0px)' : '(min-width: 99999px)');

function build(p, checking) {
  const c = p.code, opts = { date: checking ? p.startDate : p.date, kept: checking ? p.checkSaved : p.kept, checks: checking ? p.checks : null };
  const head = o => `<!doctype html><html lang="en"><head><meta charset="utf-8"><script>(${harness})(${embed(o)})</script><style>${p.given.css || ''}</style><style id="student-css">${themed(c.css || '', !checking && p.dark)}</style></head><body>${c.html ?? p.given.html ?? ''}
<script>${p.given.js || ''}</script>
<script>
`;
  opts.offset = head({ ...opts, offset: 1000 }).split('\n').length - 1;
  return head(opts) + guardLoops(c.js || '').replace(/<\/script/gi, '<\\/script') + '\n</script></body></html>';
}

const plays = [];
addEventListener('message', e => {
  for (const p of plays) {
    const { type, data } = e.data || {};
    if (p.checker && e.source === p.checker.contentWindow) { if (type === 'checks') p.marks(data); return; }
    if (p.frame && e.source === p.frame.contentWindow) {
      if (type === 'log') p.say(data);
      if (type === 'error') p.say(data.text.replace(/^Uncaught /, '') + (data.line > 0 ? ` (JavaScript line ${data.line})` : ''), true);
      if (type === 'kept') p.kept = data;
      return;
    }
  }
});

function setUp(section, index) {
  const lesson = document.body.dataset.lesson, id = `${lesson}.${index}`, flags = section.dataset;
  const take = sel => { const s = section.querySelector(`script[type="text/plain"]${sel}`); if (!s) return undefined; s.remove(); return dedent(s.textContent); };
  const p = { given: {}, solution: {}, start: {}, code: {}, kept: {}, dark: false, date: flags.date, startDate: flags.date };
  p.checkSaved = JSON.parse(flags.checkSaved || '{}');
  p.checks = take('.checks');
  for (const l of ['html', 'css', 'js']) { p.given[l] = take('.given.' + l); p.solution[l] = take('.solution.' + l); }
  if ('base' in flags) p.given.css = BASE + (p.given.css ? '\n' + p.given.css : '');
  for (const l of ['html', 'css', 'js']) { const c = take('.' + l); if (c !== undefined) p.start[l] = c; }
  const langs = Object.keys(p.start), saved = store.get('code.' + id) || {};
  for (const l of langs) p.code[l] = saved[l] ?? p.start[l];
  let mine = null;  // the student's own code, while a solution is showing

  // editors
  const tabs = mk('div', { className: 'bar' }), edit = mk('div', { className: 'edit' }, tabs), editors = {};
  const hint = mk('span', { className: 'sr', id: 'hint' + index, textContent: 'Tab adds spaces. Press Escape, then Tab, to leave the editor.' });
  const tweaks = mk('div', { className: 'tweaks' });
  for (const l of langs) {
    const pre = mk('pre', { 'aria-hidden': 'true' }), ta = mk('textarea', { spellcheck: false, autocomplete: 'off', 'aria-label': NAMES[l] + ' code', 'aria-describedby': hint.id, 'autocapitalize': 'off' });
    const box = mk('div', { className: 'code' }, pre, ta), tab = mk('button', { className: 'tab', textContent: NAMES[l], onclick: () => open(l) });
    let free = false;
    ta.oninput = () => { p.code[l] = ta.value; draw(l); if (l === 'css') drawTweaks(); changed(l); };
    ta.onblur = () => { free = false; };
    ta.onkeydown = e => {
      if (e.key === 'Escape') { free = true; return; }
      if (e.key !== 'Tab' || e.shiftKey || free || ta.readOnly) return;
      e.preventDefault();
      ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
      ta.oninput();
    };
    editors[l] = { pre, ta, box, tab };
    tabs.append(tab); edit.append(box);
  }
  edit.append(tweaks, hint);
  function open(l) { for (const k of langs) { editors[k].box.hidden = k !== l; editors[k].tab.setAttribute('aria-pressed', k === l); } tweaks.hidden = l !== 'css'; }
  function draw(l) {
    const { pre, ta } = editors[l];
    if (ta.value !== p.code[l]) ta.value = p.code[l];
    pre.innerHTML = paint(p.code[l], l) + '\n ';  // this copy sets the height, so the editor never needs to scroll
  }

  // Sliders and colour pickers made from the CSS itself; moving one rewrites the number in the code.
  function drawTweaks() {
    if (!('tweak' in flags)) return;
    tweaks.replaceChildren();
    const re = /([\w-]+):\s*(#[0-9a-f]{6}|-?\d+(?:\.\d+)?)(px)?\s*(?=;)/gi;
    [...p.code.css.matchAll(re)].slice(0, 10).forEach((m, n) => {
      const isColour = m[2][0] === '#', unit = m[3] || '', out = mk('output', { textContent: isColour ? '' : m[2] + unit });
      if (!isColour && !unit && !/weight|line-height|ratio|opacity/.test(m[1])) return;  // a bare number is only valid for a few
      const top = unit ? Math.max(40, m[2] * 2) : m[1] === 'font-weight' ? 900 : Math.max(5, m[2] * 2);
      const input = isColour ? mk('input', { type: 'color', value: m[2] })
        : mk('input', { type: 'range', min: m[1] === 'font-weight' ? 100 : 0, max: top, step: m[1] === 'font-weight' ? 100 : unit ? 1 : .1, value: m[2] });
      input.oninput = () => {
        let i = 0;
        p.code.css = p.code.css.replace(re, (all, prop, v, u) => i++ === n ? `${prop}: ${input.value}${u || ''}` : all);
        if (!isColour) out.textContent = input.value + unit;
        draw('css'); changed('css');
      };
      // Name it after its rule, e.g. ".when font-size". Two open braces means it is inside @media, which here is dark mode.
      const before = p.code.css.slice(0, m.index), rule = before.slice(0, before.lastIndexOf('{')).split(/[{};]|\*\//).pop().trim();
      const name = (before.split('{').length - before.split('}').length > 1 ? 'dark ' : '') + (m[1].startsWith('--') ? m[1] : `${rule} ${m[1]}`);
      tweaks.append(mk('label', {}, mk('span', { className: 'name', textContent: name, title: name }), input, out));
    });
  }

  // preview
  const stage = mk('div', { className: 'tall' in flags ? 'stage tall' : 'stage' }), con = mk('div', { className: 'con', 'role': 'log', 'aria-label': 'Messages from the code' }), seeBar = mk('div', { className: 'bar' }, mk('span', { textContent: 'Result' }));
  if ('dark' in flags) {
    const b = mk('button', { textContent: 'Dark mode', 'aria-pressed': 'false', onclick: () => { p.dark = !p.dark; b.setAttribute('aria-pressed', p.dark); run(); } });
    seeBar.append(b);
  }
  if (flags.date) seeBar.append(mk('label', {}, 'Pretend today is ', mk('input', { type: 'date', value: p.date, onchange: e => { p.date = e.target.value || p.startDate; run(); } })));
  if ('store' in flags) seeBar.append(mk('button', { textContent: 'Close and reopen the page', onclick: () => run() }));
  p.say = (text, bad) => { if (con.children.length < 60) con.append(mk('div', { className: bad ? 'err' : '', textContent: text })); con.scrollTop = con.scrollHeight; };

  function run() {
    con.replaceChildren();
    const f = mk('iframe', { className: 'waiting', title: 'Result', 'sandbox': 'allow-scripts', srcdoc: build(p, false) });
    f.onload = () => { if (p.frame !== f) return; for (const x of [...stage.children]) if (x !== f) x.remove(); f.className = ''; };
    p.frame = f;
    stage.append(f);
  }
  function check() {
    if (!p.checks) return;
    p.checker?.remove();
    p.checker = mk('iframe', { className: 'offscreen', title: 'Checks', 'aria-hidden': 'true', 'tabindex': '-1', 'sandbox': 'allow-scripts', srcdoc: build(p, true) });
    document.body.append(p.checker);
  }

  // checks
  const list = mk('ul', { className: 'checks' }), score = mk('span', { className: 'score', 'role': 'status' });
  if (p.checks) for (const [what] of new Function('return ' + p.checks)()) list.append(mk('li', { textContent: what }));
  p.marks = results => {
    p.results = results;
    results.forEach((ok, i) => { list.children[i].className = ok ? 'ok' : ''; list.children[i].setAttribute('aria-label', (ok ? 'Done: ' : 'Not yet: ') + list.children[i].textContent); });
    const n = results.filter(Boolean).length, all = n === results.length, text = mine ? 'This is one solution. Yours can look different.' : all ? 'All working. Nice job!' : `${n} of ${results.length} working`;
    if (score.textContent !== text) score.textContent = text;
    score.classList.toggle('all', all && !mine);
    if (all && !mine) { store.set('done', { ...store.get('done'), [lesson]: true }); }
    p.checker.remove(); p.checker = null;
  };

  let timer;
  function changed(l) {
    if (!mine) store.set('code.' + id, p.code);
    if (l === 'css' && p.frame) p.frame.contentWindow.postMessage({ css: themed(p.code.css, p.dark) }, '*');
    clearTimeout(timer);
    timer = setTimeout(() => { if (l !== 'css') run(); check(); }, 350);
  }
  function load(code) { Object.assign(p.code, code); for (const l of langs) { draw(l); editors[l].ta.readOnly = !!mine; } drawTweaks(); tweaks.inert = !!mine; run(); check(); }

  // buttons
  const acts = mk('div', { className: 'acts' }, ...(p.checks ? [score] : []));
  const sol = mk('button', { textContent: 'Show a solution', onclick: () => {
    if (mine) { const back = mine; mine = null; sol.textContent = 'Show a solution'; load(back); }
    else { mine = { ...p.code }; sol.textContent = 'Back to my code'; load(Object.fromEntries(langs.map(l => [l, p.solution[l] ?? p.start[l]]))); }
  } });
  if (langs.some(l => p.solution[l])) acts.append(sol);
  acts.append(mk('button', { textContent: 'Start over', onclick: () => {
    if (!mine && langs.some(l => p.code[l] !== p.start[l]) && !confirm('Erase your changes to this one?')) return;
    mine = null; sol.textContent = 'Show a solution'; p.kept = {}; store.set('code.' + id, null); load({ ...p.start });
  } }));

  section.append(mk('div', { className: 'bench' }, edit, mk('div', { className: 'see' }, seeBar, stage, con)));
  if (p.checks) section.append(list);
  section.append(acts);
  const given = ['html', 'css', 'js'].filter(l => p.given[l]);
  if (given.length) {
    const d = mk('details', { className: 'given' }, mk('summary', { textContent: 'Code that is already set up for you' }));
    for (const l of given) { const pre = mk('pre'); pre.innerHTML = paint(p.given[l], l); d.append(NAMES[l], pre); }
    section.append(d);
  }
  open(flags.tab || langs.at(-1));
  plays.push(p);
  load(p.code);
}

// ---- page furniture ----
const here = LESSONS.findIndex(l => l[0] === document.body.dataset.lesson), done = store.get('done') || {};
if (here >= 0) {
  const pick = mk('select', { 'aria-label': 'Go to a lesson', onchange: () => { location.href = pick.value + '.html'; } },
    ...LESSONS.map(([file, name], i) => mk('option', { value: file, textContent: `${i + 1}. ${name}${done[file] ? ' ✓' : ''}`, selected: i === here })));
  document.body.prepend(mk('header', { id: 'top' }, mk('a', { href: 'index.html', textContent: 'All lessons' }), pick));
  const link = (i, before) => LESSONS[i] ? mk('a', { href: LESSONS[i][0] + '.html', textContent: before + LESSONS[i][1] }) : mk('a', { href: 'index.html', textContent: 'All lessons' });
  document.querySelector('main').append(mk('nav', { id: 'end', 'aria-label': 'Next and previous' }, link(here - 1, 'Back: '), link(here + 1, 'Next: ')));
}
for (const ol of document.querySelectorAll('.toc')) LESSONS.forEach(([file, name, what], i) => ol.append(mk('li', { style: 'margin:0' }, mk('a', { href: file + '.html' },
  mk('span', { className: 'num', textContent: i + 1 }), mk('b', { textContent: name }), mk('span', { className: 'tick', textContent: done[file] ? '✓ Done' : '' }), mk('span', { className: 'what', textContent: what })))));
for (const pre of document.querySelectorAll('pre[data-lang]')) pre.innerHTML = paint(dedent(pre.textContent), pre.dataset.lang);
document.querySelectorAll('.play').forEach(setUp);
window.PLAYS = plays;  // handy in the browser's console
})();
