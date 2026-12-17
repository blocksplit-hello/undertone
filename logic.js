// Pure functions: no DOM, no storage. Everything here is covered by tests.
const pad = n => String(n).padStart(2, '0');
export const dayKey = d => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
export const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
export const partOfDay = d => { const h = new Date(d).getHours(); return h >= 4 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'day' : 'evening'; };

const isEntry = e => e.kind !== 'summary';
export const between = (entries, from, to) => entries.filter(e => isEntry(e) && e.day >= from && e.day <= to);

// Map of day -> average mood for that day
export function dailyAverages(entries) {
  const by = new Map();
  for (const e of entries) if (isEntry(e) && e.mood) (by.get(e.day) ?? by.set(e.day, []).get(e.day)).push(e.mood);
  return new Map([...by].sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => [k, mean(v)]));
}

// Each day counts once, so a day with five check-ins doesn't outweigh the rest.
export function rangeStats(entries, today, days) {
  const from = addDays(today, 1 - days);
  const now = between(entries, from, today);
  const prev = between(entries, addDays(from, -days), addDays(from, -1));
  const nowDays = dailyAverages(now), prevDays = dailyAverages(prev);
  const average = mean([...nowDays.values()]);
  const before = prevDays.size >= 5 && nowDays.size >= 5 ? mean([...prevDays.values()]) : null;
  return { from, average, change: before === null ? null : average - before,
    daysLogged: new Set(now.map(e => e.day)).size, entries: now.length, series: [...nowDays] };
}

export function tagStats(entries, field, min = 1) {
  const by = new Map();
  for (const e of entries) if (isEntry(e)) for (const t of e[field] ?? []) {
    const v = by.get(t) ?? by.set(t, { count: 0, moods: [] }).get(t);
    v.count++; if (e.mood) v.moods.push(e.mood);
  }
  return [...by].map(([tag, v]) => ({ tag, count: v.count, average: mean(v.moods) }))
    .filter(t => t.count >= min).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

// Today not being logged yet does not break a streak.
export function streak(entries, today) {
  const days = new Set(entries.filter(isEntry).map(e => e.day));
  let k = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(k)) { n++; k = addDays(k, -1); }
  return n;
}

export function search(entries, q, mood = 0) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter(e => {
    if (mood && e.mood !== mood) return false;
    const hay = [e.text, e.prompt, ...(e.feelings ?? []), ...(e.about ?? [])].join(' ').toLowerCase();
    return words.every(w => hay.includes(w));
  }).sort((a, b) => b.at - a.at);
}

export function lookBack(entries, today) {
  const d = fromKey(today), out = [];
  for (const [label, y, m] of [['A year ago', 1, 0], ['Six months ago', 0, 6], ['A month ago', 0, 1]]) {
    const t = new Date(d.getFullYear() - y, d.getMonth() - m, d.getDate(), 12);
    if (t.getDate() !== d.getDate()) continue; // e.g. no 31 June
    const hit = entries.find(e => isEntry(e) && e.day === dayKey(t) && e.text);
    if (hit) out.push({ label, entry: hit });
  }
  return out;
}

export function weeklyPrompt(entries, today, moodNames) {
  const from = addDays(today, -6);
  const week = between(entries, from, today).sort((a, b) => a.at - b.at);
  if (!week.length) return null;
  const prior = mean([...dailyAverages(between(entries, addDays(from, -7), addDays(from, -1))).values()]);
  const lines = week.map(e => {
    const t = new Date(e.at);
    const head = `${t.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}, ${pad(t.getHours())}:${pad(t.getMinutes())}`;
    return [head, e.mood && `Mood: ${e.mood}/5 (${moodNames[e.mood]})`, e.feelings?.length && `Feelings: ${e.feelings.join(', ')}`,
      e.about?.length && `About: ${e.about.join(', ')}`, e.text && (e.prompt ? `Prompt: ${e.prompt}\n${e.text}` : e.text)].filter(Boolean).join('\n');
  });
  return `Here is my mood log and journal for the past 7 days. Write me a short weekly reflection, speaking to me as "you".

Cover:
1. How the week went overall, in two or three sentences.
2. Patterns you can point to in the entries. Mention the day, and say when there is too little to go on.
3. One thing that seemed to help and one that seemed to drain me.
4. One question worth thinking about next week.

Keep it under 250 words, warm but honest. Don't diagnose me or invent anything that isn't here.
${prior === null ? '' : `\nMy average mood the week before was ${prior.toFixed(1)} out of 5.\n`}
--- Entries ---

${lines.join('\n\n')}`;
}

const strings = a => Array.isArray(a) ? a.filter(x => typeof x === 'string').map(x => x.slice(0, 60)).slice(0, 60) : [];
export function cleanEntry(e) {
  if (!e || typeof e.id !== 'string' || !Number.isFinite(e.at) || Number.isNaN(new Date(e.at).getTime())) return null;
  return { id: e.id, at: e.at, day: /^\d{4}-\d\d-\d\d$/.test(e.day) ? e.day : dayKey(e.at),
    mood: [1, 2, 3, 4, 5].includes(e.mood) ? e.mood : null, feelings: strings(e.feelings), about: strings(e.about),
    text: typeof e.text === 'string' ? e.text : '', prompt: typeof e.prompt === 'string' ? e.prompt : '',
    kind: e.kind === 'summary' ? 'summary' : 'entry', updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : e.at };
}
export function readBackup(json) {
  const d = JSON.parse(json);
  if (d?.app !== 'undertone' || !Array.isArray(d.entries)) throw new Error('Not an Undertone backup');
  return { entries: d.entries.map(cleanEntry).filter(Boolean),
    lines: Array.isArray(d.lines) ? d.lines.filter(x => typeof x === 'string').map(x => x.slice(0, 200)) : [] };
}
// Returns only what has to be written: new entries, and ones newer than what is on the phone.
export function mergeNew(existing, incoming) {
  const have = new Map(existing.map(e => [e.id, e]));
  return incoming.filter(e => !have.has(e.id) || e.updatedAt > have.get(e.id).updatedAt);
}
