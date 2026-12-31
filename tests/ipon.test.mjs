import assert from 'node:assert/strict';
import test from 'node:test';
import { displayedIponGoal, iponProgress } from '../src/planning.ts';

const goal = (id, cents, targetCents = 10000) => ({ id, name: `Goal ${id}`, kind: 'goal', cents, targetCents });

test('a featured Ipon goal takes priority even after reaching its target', () => {
  const goals = [goal(1, 2000), goal(2, 12000)];
  assert.equal(displayedIponGoal(goals, 2).id, 2);
  assert.equal(displayedIponGoal(goals, null).id, 1);
});

test('a released or unset featured goal falls back to the oldest unfinished one', () => {
  const goals = [goal(1, 10000), goal(2, 3000), goal(3, 6000)];
  assert.equal(displayedIponGoal(goals, 4).id, 2);
  assert.equal(displayedIponGoal([goals[0]], null).id, 1);
  assert.equal(displayedIponGoal([], null), undefined);
});

test('Ipon progress keeps exact centavos and stops at a full bar', () => {
  assert.deepEqual(iponProgress(goal(1, 1234)), { target: 10000, remaining: 8766, progress: 0.1234 });
  assert.deepEqual(iponProgress(goal(2, 12000)), { target: 10000, remaining: 0, progress: 1 });
});
