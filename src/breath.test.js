import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breathAt, transitionsBetween, sessionPlan, cycleDuration } from './breath.js';

const r46 = { inhale: 4, holdAfterInhale: 0, exhale: 6, holdAfterExhale: 0 };
const square = { inhale: 4, holdAfterInhale: 4, exhale: 4, holdAfterExhale: 4 };
const r478 = { inhale: 4, holdAfterInhale: 7, exhale: 8, holdAfterExhale: 0 };

test('durée de cycle et plan de séance en cycles entiers', () => {
  assert.equal(cycleDuration(r46), 10);
  assert.deepEqual(sessionPlan(r46, 10), { cycle: 10, cycles: 60, length: 600 });
  assert.deepEqual(sessionPlan(r478, 10), { cycle: 19, cycles: 32, length: 608 });
  assert.equal(sessionPlan(square, 0.1).cycles, 1); // au moins un cycle
});

test('phase dérivée du temps, sans dérive même très loin', () => {
  assert.equal(breathAt(r46, 0).phase, 'inhale');
  assert.equal(breathAt(r46, 3.99).phase, 'inhale');
  assert.equal(breathAt(r46, 4).phase, 'exhale');
  const late = breathAt(r46, 590 + 2);
  assert.equal(late.phase, 'inhale');
  assert.equal(late.cycle, 59);
  assert.ok(Math.abs(late.progress - 0.5) < 1e-9);
});

test("valeur de l'orbe : bas au départ, haut en fin d'inspiration et pendant la rétention", () => {
  assert.equal(breathAt(r46, 0).value, -1);
  assert.ok(Math.abs(breathAt(r46, 2).value) < 1e-9);
  assert.equal(breathAt(square, 5).value, 1);
  assert.equal(breathAt(square, 13).value, -1);
});

test('transitions : départ inclus, fin de séance exclue (gong)', () => {
  const plan = sessionPlan(r46, 1); // 6 cycles, 60 s
  const all = transitionsBetween(r46, -5, 1000, plan.length);
  assert.equal(all.length, 6 * 2); // 2 par cycle : départ + haut + … , sans la fin
  assert.deepEqual(all.slice(0, 3), [
    { time: 0, phase: 'inhale', isTop: false },
    { time: 4, phase: 'exhale', isTop: true },
    { time: 10, phase: 'inhale', isTop: false },
  ]);
  assert.ok(all.every((t) => t.time >= 0 && t.time < 60));
});

test('reprise après pause : rien de rejoué avant le point de reprise', () => {
  const plan = sessionPlan(r46, 1);
  const after = transitionsBetween(r46, 4, 12, plan.length);
  assert.deepEqual(after.map((x) => x.time), [10]);
});

test("transitions découpées en fenêtres : ni doublon ni oubli", () => {
  const plan = sessionPlan(square, 2);
  const whole = transitionsBetween(square, -1, plan.length, plan.length);
  const chunks = [];
  chunks.push(...transitionsBetween(square, -1, 0, plan.length));
  for (let t = 0; t < plan.length; t += 0.7) chunks.push(...transitionsBetween(square, t, t + 0.7, plan.length));
  assert.deepEqual(chunks, whole);
  assert.deepEqual(whole.slice(0, 5).map((x) => [x.time, x.isTop]), [[0, false], [4, true], [8, true], [12, false], [16, false]]);
});
