import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../logic.js';
const E = (day, mood, x = {}) => ({ id: day + mood + Math.random(), at: L.fromKey(day).getTime(), day, mood, feelings: [], about: [], text: '', prompt: '', kind: 'entry', updatedAt: 1, ...x });

test('day maths survives month ends and daylight saving', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays('2026-10-03', 2), '2026-10-05');
  assert.equal(L.daysBetween('2026-09-30', '2026-10-31'), 31);
});
test('each day counts once in the average', () => {
  const r = L.rangeStats([E('2026-12-01', 5), E('2026-12-01', 5), E('2026-12-01', 5), E('2026-12-02', 1)], '2026-12-02', 30);
  assert.equal(r.average, 3); assert.equal(r.change, null); assert.equal(r.daysLogged, 2);
});
test('change compares with the period before', () => {
  const list = []; for (let i = 0; i < 60; i++) list.push(E(L.addDays('2026-12-31', -i), i < 30 ? 4 : 3));
  assert.equal(L.rangeStats(list, '2026-12-31', 30).change, 1);
});
test('streak allows today to be unlogged but breaks on a gap', () => {
  const list = [E('2026-12-16', 3), E('2026-12-15', 3), E('2026-12-13', 3)];
  assert.equal(L.streak(list, '2026-12-17'), 2); assert.equal(L.streak(list, '2026-12-18'), 0);
});
test('search needs every word and respects mood', () => {
  const list = [E('2026-12-16', 4, { text: 'Long run by the beach', about: ['Exercise'] }), E('2026-12-15', 2, { text: 'beach was cold' })];
  assert.equal(L.search(list, 'beach exercise').length, 1); assert.equal(L.search(list, 'beach', 2).length, 1);
});
test('summaries never affect stats', () => {
  const list = [E('2026-12-16', null, { kind: 'summary', text: 'x' })];
  assert.equal(L.streak(list, '2026-12-16'), 0); assert.equal(L.weeklyPrompt(list, '2026-12-16', []), null);
});
test('weekly prompt holds 7 days only', () => {
  const p = L.weeklyPrompt([E('2026-12-17', 4, { text: 'inside' }), E('2026-12-11', 4, { text: 'edge' }), E('2026-12-10', 2, { text: 'outside' })], '2026-12-17', ['', 'a', 'b', 'c', 'Good', 'e']);
  assert.match(p, /inside/); assert.match(p, /edge/); assert.doesNotMatch(p, /outside/); assert.match(p, /week before was 2\.0/);
});
test('look back skips dates that do not exist', () => {
  assert.equal(L.lookBack([E('2026-07-01', 3, { text: 'x' })], '2026-07-31').length, 0);
  assert.equal(L.lookBack([E('2026-11-17', 3, { text: 'x' })], '2026-12-17')[0].label, 'A month ago');
});
test('restore keeps the newer copy and rejects other files', () => {
  const a = E('2026-12-01', 3, { id: 'a', updatedAt: 5 });
  assert.equal(L.mergeNew([a], [{ ...a, updatedAt: 4 }]).length, 0); assert.equal(L.mergeNew([a], [{ ...a, updatedAt: 6 }]).length, 1);
  assert.throws(() => L.readBackup('{"entries":[]}'));
  assert.equal(L.readBackup(JSON.stringify({ app: 'undertone', entries: [a, { bad: 1 }, null] })).entries.length, 1);
});
