import { MOODS, FEELINGS, ABOUT, PROMPTS, LINES } from './content.js';
import * as L from './logic.js';
import * as db from './db.js';
const { pref } = db;

let entries = [], tab = 'today', range = 30, calMonth = null, query = '', moodFilter = 0, shown = 40, dayFilter = null;
const $ = s => document.querySelector(s);
const today = () => L.dayKey(Date.now());

// Builds elements. Text always goes in as text, never as HTML.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'css') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(x => x != null && x !== false));
  return el;
}
function s(tag, props = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...kids); return el;
}
// The mood mark: one line that sags on a rough day and lifts on a great one.
function mark(mood, size = 40) {
  const m = MOODS[mood], bend = [0, -13, -6, 0, 7, 13][mood], y = 24 - bend / 3;
  return s('svg', { class: 'mark', viewBox: '0 0 48 48', width: size, height: size, 'aria-hidden': 'true' },
    s('circle', { cx: 24, cy: 24, r: 24, fill: m.color }),
    s('path', { d: `M13 ${y} Q24 ${y + bend * 1.4} 35 ${y}`, fill: 'none', stroke: m.ink, 'stroke-width': 4, 'stroke-linecap': 'round' }));
}
const fmt = (d, o) => new Date(d).toLocaleDateString('en-AU', o);
const longDay = k => k === today() ? 'Today' : k === L.addDays(today(), -1) ? 'Yesterday'
  : fmt(L.fromKey(k), { weekday: 'long', day: 'numeric', month: 'long', ...(k.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) });
const time = t => new Date(t).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const paint = (el, avg) => { const m = MOODS[Math.round(avg)]; el.style.background = m.color; el.style.color = m.ink; };
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600); }
async function attempt(fn, fail) { try { return await fn(); } catch (e) { console.error(e); toast(fail); return false; } }
async function reload() { entries = (await db.all()).sort((a, b) => b.at - a.at); }

const moodRow = (onpick, current) => h('div', { class: 'moods', role: 'group', 'aria-label': 'Mood' }, [1, 2, 3, 4, 5].map(i =>
  h('button', { class: 'mood', type: 'button', 'aria-pressed': current === undefined ? null : String(current === i), onclick: () => onpick(i) }, mark(i, 56), MOODS[i].name)));

function entryRow(e, showDay) {
  const tags = [...e.feelings, ...e.about].join(', ');
  const title = e.kind === 'summary' ? 'Weekly summary' : e.mood ? MOODS[e.mood].name : 'Journal';
  return h('button', { class: 'entry', onclick: () => openEditor(e) }, e.mood ? mark(e.mood) : h('span', { class: 'blank' }),
    h('div', { class: 'body' }, h('div', { class: 'row between' }, h('h3', {}, title), h('span', { class: 'soft small' }, showDay ? fmt(e.at, { day: 'numeric', month: 'short', year: 'numeric' }) : time(e.at))),
      tags && h('p', { class: 'soft small' }, tags), e.text && h('p', { class: 'text' }, e.text)));
}

/* ---------- Today ---------- */
function lineForToday() {
  const last = entries.find(e => e.mood && e.day === today());
  const pool = last && last.mood <= 2 ? LINES.low : [...pref.get('lines', []), ...LINES.any];
  return pool[(L.daysBetween('2026-01-01', today()) + pref.get('lineSkip', 0)) % pool.length];
}
function viewToday() {
  const part = L.partOfDay(Date.now()), k = today(), avgs = L.dailyAverages(entries);
  const todays = entries.filter(e => e.day === k), run = L.streak(entries, k), back = L.lookBack(entries, k), draft = pref.get('draft');
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const week = [6, 5, 4, 3, 2, 1, 0].map(n => L.addDays(k, -n));
  const line = h('p', { class: 'line' }, lineForToday());
  const lastBackup = pref.get('backupAt', 0), real = entries.length;
  const overdue = real >= 7 && Date.now() - lastBackup > 14 * 864e5;
  return [
    h('p', { class: 'soft' }, fmt(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', {}, { morning: 'How are you this morning?', day: 'How is today going?', evening: 'How was today?' }[part]),
    !installed && /iPhone|iPad/.test(navigator.userAgent) && h('div', { class: 'card', css: { 'margin-top': '16px' } }, h('h3', {}, 'Add this to your Home Screen first'),
      h('p', { class: 'small soft' }, 'In Safari, tap Share, then Add to Home Screen. Entries you make in this tab won’t carry across.')),
    h('div', { css: { margin: '22px 0 14px' } }, moodRow(i => openEditor(null, { mood: i }))),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn quiet full', onclick: () => openEditor(null, {}) }, 'Just write'),
      draft && h('button', { class: 'btn full', onclick: () => openEditor(null, draft) }, 'Finish your draft')),
    todays.length > 0 && [h('h2', {}, 'Today so far'), h('div', { class: 'list' }, todays.map(e => entryRow(e)))],
    h('h2', {}, 'This week'),
    h('div', { class: 'week' }, week.map(d => {
      const c = h('div', { class: 'day' + (d === k ? ' today' : '') }, String(+d.slice(8)));
      if (avgs.has(d)) paint(c, avgs.get(d));
      return h('div', {}, fmt(L.fromKey(d), { weekday: 'narrow' }), c);
    })),
    run > 1 && h('p', { class: 'soft small', css: { 'margin-top': '12px' } }, `${run} days in a row.`),
    h('h2', {}, 'A line for today'),
    h('div', { class: 'card' }, line, h('button', { class: 'link', onclick: () => { pref.set('lineSkip', pref.get('lineSkip', 0) + 1); line.textContent = lineForToday(); } }, 'Show another')),
    back.map(b => [h('h2', {}, b.label), h('div', { class: 'list' }, entryRow(b.entry, true))]),
    overdue && [h('h2', {}, 'Time for a backup'), h('div', { class: 'card stack' }, h('p', {}, lastBackup ? 'Your last backup was over two weeks ago.' : 'Your entries only exist on this phone.'),
      h('button', { class: 'btn quiet', onclick: backup }, 'Save a backup'))],
  ];
}

/* ---------- Editor ---------- */
function openEditor(existing, seed = {}) {
  const dlg = $('#editor'), isSummary = existing?.kind === 'summary';
  const prompts = PROMPTS[L.partOfDay(Date.now())];
  const start = existing ?? { mood: null, feelings: [], about: [], text: '', at: Date.now(), prompt: prompts[L.daysBetween('2026-01-01', today()) % prompts.length], ...seed };
  const e = { ...start, feelings: [...start.feelings], about: [...start.about] };
  let touchedTime = !!existing;
  const keep = () => { if (!existing && (e.mood || e.text.trim() || e.feelings.length || e.about.length)) { const { mood, feelings, about, text, prompt } = e; pref.set('draft', { mood, feelings, about, text, prompt }); } };
  const tint = () => { const m = MOODS[e.mood]; for (const [p, v] of [['--mood', m?.color], ['--mood-ink', m?.ink]]) v ? dlg.style.setProperty(p, v) : dlg.style.removeProperty(p); };
  const moodBox = h('div');
  const drawMoods = () => { moodBox.replaceChildren(moodRow(i => { e.mood = e.mood === i ? null : i; tint(); drawMoods(); keep(); check(); }, e.mood)); };
  const chips = (list, field) => h('div', { class: 'chips' }, [...new Set([...list, ...e[field]])].map(t => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(e[field].includes(t)), onclick: ev => {
    const on = !e[field].includes(t); e[field] = on ? [...e[field], t] : e[field].filter(x => x !== t); ev.currentTarget.setAttribute('aria-pressed', String(on)); keep(); check(); } }, t)));
  const ta = h('textarea', { 'aria-label': 'Journal', placeholder: 'Write, or tap the microphone on your keyboard and talk.', value: e.text, oninput: () => { e.text = ta.value; grow(); keep(); check(); } });
  const grow = () => { const y = dlg.scrollTop; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; dlg.scrollTop = y; };
  const promptText = h('p', { css: { 'font-weight': '600' } }, e.prompt || 'Your words');
  const local = t => { const d = new Date(t); return `${L.dayKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const when = h('input', { class: 'field', type: 'datetime-local', 'aria-label': 'Date and time', value: local(e.at), max: local(Date.now()), onchange: () => { const t = new Date(when.value).getTime(); if (Number.isFinite(t) && t <= Date.now()) { e.at = t; touchedTime = true; } else when.value = local(e.at); } });
  const save = h('button', { class: 'btn full', type: 'button', onclick: async () => {
    save.disabled = true;
    const at = touchedTime ? e.at : Date.now();
    const rec = L.cleanEntry({ ...e, at, day: L.dayKey(at), id: existing?.id ?? crypto.randomUUID(), text: e.text.trim(), prompt: e.text.trim() ? e.prompt : '', updatedAt: Date.now() });
    const ok = await attempt(async () => { await db.put([rec]); return true; }, 'That didn’t save. Your draft is still here.');
    if (!ok) { save.disabled = false; return; }
    if (!existing) pref.del('draft');
    navigator.storage?.persist?.().catch(() => {});
    await reload(); dlg.close(); render(); toast('Saved');
  } }, 'Save');
  const check = () => { save.disabled = !(e.mood || e.text.trim() || e.feelings.length || e.about.length); };
  dlg.replaceChildren(h('div', { class: 'inner' },
    h('div', { class: 'row between' }, h('button', { class: 'link', type: 'button', onclick: () => dlg.close() }, 'Close'),
      !existing && h('button', { class: 'link', type: 'button', onclick: () => { if (!pref.get('draft') || confirm('Discard this draft?')) { pref.del('draft'); dlg.close(); } } }, 'Discard')),
    !isSummary && [h('h2', { css: { 'margin-top': '8px' } }, 'How do you feel?'), moodBox, h('h2', {}, 'Any of these?'), chips(FEELINGS, 'feelings'), h('h2', {}, 'What’s it about?'), chips(ABOUT, 'about')],
    h('h2', {}, isSummary ? 'Weekly summary' : 'Anything on your mind?'),
    h('div', { class: 'paper' }, !isSummary && h('div', { class: 'row between', css: { 'align-items': 'flex-start' } }, promptText,
      !existing && h('button', { class: 'link', type: 'button', css: { 'white-space': 'nowrap', 'margin-top': '-9px' }, onclick: () => { e.prompt = prompts[(prompts.indexOf(e.prompt) + 1) % prompts.length]; promptText.textContent = e.prompt; keep(); } }, 'New prompt')), ta),
    h('h2', {}, 'When'), when, h('div', { css: { 'margin-top': '20px' } }, save),
    existing && h('button', { class: 'btn danger full', type: 'button', onclick: async () => {
      if (!confirm('Delete this entry? This can’t be undone.')) return;
      if (await attempt(async () => { await db.remove(existing.id); return true; }, 'That didn’t delete. Try again.')) { await reload(); dlg.close(); render(); toast('Deleted'); }
    } }, 'Delete entry')));
  tint(); drawMoods(); check(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; grow(); keep();
  dlg.onclose = () => render();
}

/* ---------- Journal ---------- */
function viewJournal() {
  const out = h('div');
  const draw = () => {
    let hits = L.search(entries, query, moodFilter);
    if (dayFilter) hits = hits.filter(e => e.day === dayFilter);
    const groups = new Map();
    for (const e of hits.slice(0, shown)) (groups.get(e.day) ?? groups.set(e.day, []).get(e.day)).push(e);
    out.replaceChildren(...(dayFilter ? [h('button', { class: 'link', onclick: () => { dayFilter = null; draw(); } }, 'Show all days')] : []),
      ...(hits.length ? [] : [h('p', { class: 'soft', css: { 'margin-top': '28px' } }, entries.length ? 'Nothing matches that.' : 'Your entries will show up here after your first check-in.')]),
      ...[...groups].flatMap(([d, list]) => [h('h2', {}, longDay(d)), h('div', { class: 'list' }, list.map(e => entryRow(e)))]),
      ...(hits.length > shown ? [h('button', { class: 'btn quiet full', css: { 'margin-top': '20px' }, onclick: () => { shown += 40; draw(); } }, 'Show more')] : []));
  };
  const box = h('input', { class: 'search', type: 'search', placeholder: 'Search your entries', 'aria-label': 'Search your entries', value: query, oninput: () => { query = box.value; shown = 40; draw(); } });
  const filters = h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter by mood' }, [0, 5, 4, 3, 2, 1].map(i => h('button', { class: 'chip', 'aria-pressed': String(moodFilter === i), onclick: ev => {
    moodFilter = i; shown = 40; for (const b of filters.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); draw(); } }, i ? MOODS[i].name : 'All')));
  draw();
  return [h('h1', {}, 'Journal'), box, filters, out];
}

/* ---------- Insights ---------- */
function chart(series, from, days) {
  const W = 340, H = 176, l = 44, r = 8, t = 10, b = 26;
  const x = k => l + L.daysBetween(from, k) / (days - 1) * (W - l - r), y = v => t + (5 - v) / 4 * (H - t - b);
  const svg = s('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Daily mood over the last ${days} days` });
  for (const v of [1, 2, 3, 4, 5]) { const tx = s('text', { x: 0, y: y(v) + 4 }); tx.textContent = MOODS[v].name; svg.append(s('line', { class: 'grid', x1: l, x2: W - r, y1: y(v), y2: y(v) }), tx); }
  // Break the line across gaps of more than a week rather than guess at them
  let d = '', prev = null;
  for (const [k, v] of series) { d += `${prev && L.daysBetween(prev, k) <= 7 ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`; prev = k; }
  svg.append(s('path', { class: 'trend', d }));
  for (const [k, v] of series) svg.append(s('circle', { cx: x(k), cy: y(v), r: days > 100 ? 2.5 : 4.5, fill: MOODS[Math.round(v)].color }));
  const end = L.addDays(from, days - 1), o = { day: 'numeric', month: 'short' };
  const a = s('text', { x: l, y: H - 6 }), z = s('text', { x: W - r, y: H - 6, 'text-anchor': 'end' });
  a.textContent = fmt(L.fromKey(from), o); z.textContent = fmt(L.fromKey(end), o); svg.append(a, z);
  return svg;
}
function calendar() {
  const [y, m] = calMonth.split('-').map(Number), first = new Date(y, m - 1, 1, 12), n = new Date(y, m, 0).getDate(), avgs = L.dailyAverages(entries);
  const has = new Set(entries.map(e => e.day));
  const move = d => { const t = new Date(y, m - 1 + d, 1, 12); calMonth = L.dayKey(t).slice(0, 7); render(true); };
  const cells = Array.from({ length: (first.getDay() + 6) % 7 }, () => h('span'));
  for (let i = 1; i <= n; i++) {
    const k = `${calMonth}-${String(i).padStart(2, '0')}`, a = avgs.get(k);
    const c = h('button', { class: 'day' + (k === today() ? ' today' : '') + (k > today() ? ' future' : ''), disabled: !has.has(k), 'aria-label': `${longDay(k)}${a ? ', ' + MOODS[Math.round(a)].name : ''}`,
      onclick: () => { dayFilter = k; query = ''; moodFilter = 0; go('journal'); } }, String(i));
    if (a) paint(c, a); cells.push(c);
  }
  return h('div', { class: 'card' }, h('div', { class: 'row between' }, h('button', { class: 'link', onclick: () => move(-1) }, 'Back'), h('h3', {}, fmt(first, { month: 'long', year: 'numeric' })),
    h('button', { class: 'link', disabled: calMonth >= today().slice(0, 7), css: calMonth >= today().slice(0, 7) ? { opacity: '.3' } : {}, onclick: () => move(1) }, 'Next')),
    h('div', { class: 'cal' }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => h('span', {}, x)), cells));
}
function viewInsights() {
  calMonth ??= today().slice(0, 7);
  const st = L.rangeStats(entries, today(), range), inRange = L.between(entries, st.from, today());
  const feelings = L.tagStats(inRange, 'feelings').slice(0, 6), about = L.tagStats(inRange, 'about', 3).filter(t => t.average).slice(0, 8);
  const c = st.change, trend = c === null ? 'Not enough earlier entries to compare yet.' : Math.abs(c) < .15 ? `About the same as the ${range} days before.` : `${c > 0 ? 'Up' : 'Down'} ${Math.abs(c).toFixed(1)} on the ${range} days before.`;
  return [h('h1', {}, 'Insights'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Time period' }, [[30, '30 days'], [90, '90 days'], [365, 'Year']].map(([n, t]) => h('button', { 'aria-pressed': String(range === n), onclick: () => { range = n; render(true); } }, t))),
    h('div', { class: 'card' }, st.average === null ? h('p', { class: 'soft' }, 'Log your mood for a few days and your trend will appear here.') : [
      h('div', { class: 'row' }, h('span', { class: 'big' }, st.average.toFixed(1)), h('span', { class: 'soft small' }, `average out of 5, from ${plural(st.daysLogged, 'day')}`)),
      h('p', { class: 'small', css: { 'margin-top': '8px' } }, trend), chart(st.series, st.from, range)]),
    h('h2', {}, 'Month by month'), calendar(),
    feelings.length > 0 && [h('h2', {}, 'What you felt most'), h('div', { class: 'card' }, feelings.map(f => h('div', { class: 'bar' }, f.tag, h('i', { css: { width: f.count / feelings[0].count * 100 + '%' } }), h('span', { class: 'soft' }, String(f.count)))))],
    about.length > 0 && [h('h2', {}, 'Your mood when it’s about…'), h('div', { class: 'card' }, about.sort((a, b) => b.average - a.average).map(f => h('div', { class: 'bar' }, f.tag, h('i', { css: { width: (f.average - .5) / 4.5 * 100 + '%', background: MOODS[Math.round(f.average)].color } }), h('span', { class: 'soft' }, f.average.toFixed(1)))),
      h('p', { class: 'soft small', css: { 'margin-top': '8px' } }, 'Shows topics you’ve tagged at least three times. These go together; one may not cause the other.'))],
    h('h2', {}, 'Your week, summed up'), weekly()];
}
function weekly() {
  const text = L.weeklyPrompt(entries, today(), MOODS.map(m => m?.name));
  if (!text) return h('div', { class: 'card' }, h('p', { class: 'soft' }, 'Once you have an entry from the past 7 days, you can have Claude sum up your week.'));
  const reply = h('textarea', { class: 'field', 'aria-label': 'Claude’s summary', placeholder: 'Paste Claude’s reply here to keep it' });
  return h('div', { class: 'card stack' },
    h('p', {}, 'Copy your last 7 days, then paste them into Claude. Your writing goes to Claude only if you paste it there.'),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => attempt(async () => { await navigator.clipboard.writeText(text); toast('Copied. Paste it into Claude.'); }, 'Couldn’t copy. Try again.') }, 'Copy my week'),
      h('a', { class: 'btn quiet', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener noreferrer' }, 'Open Claude')),
    reply, h('button', { class: 'btn quiet', onclick: async () => {
      if (!reply.value.trim()) return toast('Paste the summary first');
      const at = Date.now();
      if (await attempt(async () => { await db.put([L.cleanEntry({ id: crypto.randomUUID(), at, day: L.dayKey(at), text: reply.value.trim(), kind: 'summary', updatedAt: at })]); return true; }, 'That didn’t save. Try again.')) { await reload(); render(true); toast('Saved to your journal'); }
    } }, 'Save summary'));
}

/* ---------- Settings ---------- */
async function backup() {
  const name = `undertone-backup-${today()}.json`;
  const file = new File([JSON.stringify({ app: 'undertone', version: 1, savedAt: Date.now(), entries, lines: pref.get('lines', []) }, null, 1)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const url = URL.createObjectURL(file); h('a', { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
    pref.set('backupAt', Date.now()); render(true); toast('Backup created');
  } catch (e) { if (e.name !== 'AbortError') toast('The backup didn’t work. Try again.'); }
}
function viewSettings() {
  const mine = pref.get('lines', []), last = pref.get('backupAt', 0);
  const add = h('input', { class: 'field', placeholder: 'I am…', 'aria-label': 'New line', maxlength: 200 });
  const pick = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => attempt(async () => {
    const data = L.readBackup(await pick.files[0].text()), fresh = L.mergeNew(entries, data.entries);
    await db.put(fresh); pref.set('lines', [...new Set([...mine, ...data.lines])]); await reload(); render(true); toast(fresh.length ? `Restored ${fresh.length === 1 ? '1 entry' : fresh.length + ' entries'}` : 'Everything in that backup is already here');
  }, 'That file isn’t an Undertone backup.') });
  return [h('h1', {}, 'Settings'),
    h('h2', {}, 'Backup'), h('div', { class: 'card stack' }, h('p', {}, `${entries.length === 1 ? '1 entry' : entries.length + ' entries'} on this phone. ${last ? 'Last backup ' + fmt(last, { day: 'numeric', month: 'long' }) + '.' : 'No backup yet.'}`),
      h('p', { class: 'soft small' }, 'Deleting the app’s icon deletes your entries. Choose Save to Files, then iCloud Drive, to keep a copy. The file isn’t encrypted.'),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: backup }, 'Save a backup'), h('button', { class: 'btn quiet', onclick: () => pick.click() }, 'Restore'), pick)),
    h('h2', {}, 'Your own lines'), h('div', { class: 'card stack' }, h('p', { class: 'soft small' }, 'These join the rotation in “A line for today”.'),
      mine.map((t, i) => h('div', { class: 'row between' }, h('span', {}, t), h('button', { class: 'link', 'aria-label': `Remove: ${t}`, onclick: () => { pref.set('lines', mine.filter((_, j) => j !== i)); render(true); } }, 'Remove'))),
      add, h('button', { class: 'btn quiet', onclick: () => { if (add.value.trim()) { pref.set('lines', [...mine, add.value.trim()]); render(true); } } }, 'Add line')),
    h('h2', {}, 'Daily reminder'), h('div', { class: 'card' }, h('p', {}, 'In the Reminders app, make one that repeats every day at the time you want to check in.')),
    h('h2', {}, 'Delete everything'), h('div', { class: 'card stack' }, h('p', { class: 'soft small' }, 'Removes every entry from this phone. Backups you saved elsewhere stay.'),
      h('button', { class: 'btn danger', onclick: async () => { if (confirm('Delete every entry on this phone? This can’t be undone.') && await attempt(async () => { await db.clear(); return true; }, 'That didn’t work. Try again.')) { pref.del('draft'); await reload(); render(); toast('All entries deleted'); } } }, 'Delete all entries'))];
}

/* ---------- Shell ---------- */
const TABS = { today: ['Today', viewToday, 'M4 14a8 8 0 0 1 16 0M2 18h20M12 2v2'], journal: ['Journal', viewJournal, 'M5 4h14v16H5zM9 9h6M9 13h6'], insights: ['Insights', viewInsights, 'M3 17l5-6 4 4 8-9'], settings: ['Settings', viewSettings, 'M4 8h9M19 8h1M4 16h1M11 16h9M16 5.5v5M8 13.5v5'] };
function go(t) { if (t !== 'journal' || tab === 'journal') dayFilter = null; tab = t; render(); }
function render(stay) {
  const y = scrollY;
  $('#view').replaceChildren(...TABS[tab][1]().flat(9).filter(Boolean));
  $('#tabs').replaceChildren(...Object.entries(TABS).map(([k, [name, , d]]) => h('button', { 'aria-current': k === tab ? 'page' : null, onclick: () => go(k) },
    s('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, s('path', { d })), name)));
  scrollTo(0, stay ? y : 0);
}
let seenDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#editor').open && seenDay !== today()) { seenDay = today(); calMonth = null; render(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
try { await reload(); render(); } catch (e) { console.error(e); $('#view').replaceChildren(h('h1', {}, 'Your journal couldn’t open'), h('p', {}, 'Close the app fully and open it again. If you’re in a private tab, use a normal one.')); }
