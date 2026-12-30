import assert from 'node:assert/strict';
import test from 'node:test';
import { isCarouselTouch, swipeDestination } from '../src/swipeNavigation.ts';

const release = (translationX, velocityX = 0, translationY = 0, canceled = false) => ({
  translationX, translationY, velocityX, canceled,
});

test('tab swipes cross Today, Plan, History, and Settings in both directions', () => {
  for (const axis of [-1, 1]) {
    let page = 0;
    for (const next of [1, 2, 3, 3]) {
      page = swipeDestination(page, 3, 380, axis, release(75 * axis));
      assert.equal(page, next);
    }
    for (const next of [2, 1, 0, 0]) {
      page = swipeDestination(page, 3, 380, axis, release(-75 * axis));
      assert.equal(page, next);
    }
  }
});

test('a short flick advances one page and a quick reversal can return', () => {
  assert.equal(swipeDestination(0, 3, 380, -1, release(-23, -680)), 1);
  assert.equal(swipeDestination(1, 3, 380, -1, release(-23, -680)), 2);
  assert.equal(swipeDestination(2, 3, 380, -1, release(23, 680)), 1);
  assert.equal(swipeDestination(1, 3, 380, -1, release(-23, 680)), 1);
});

test('small drags, vertical scrolls, and canceled swipes keep the selected page', () => {
  assert.equal(swipeDestination(1, 3, 380, -1, release(-24)), 1);
  assert.equal(swipeDestination(1, 3, 380, -1, release(-61, -700, 70)), 1);
  assert.equal(swipeDestination(1, 3, 380, -1, release(-90, -700, 0, true)), 1);
});

test('card swipes stop at Ipon or Free to spend instead of overflowing', () => {
  assert.equal(swipeDestination(0, 1, 320, -1, release(-67)), 1);
  assert.equal(swipeDestination(1, 1, 320, -1, release(-67)), 1);
  assert.equal(swipeDestination(1, 1, 320, -1, release(67)), 0);
});

test('Today routes card swipes by the finger-down point even after scrolling', () => {
  assert.equal(isCarouselTouch(110, 0, 110, 330), true);
  assert.equal(isCarouselTouch(330, 0, 110, 330), false);
  assert.equal(isCarouselTouch(79, 250, 110, 330), true);
  assert.equal(isCarouselTouch(80, 250, 110, 330), false);
  assert.equal(isCarouselTouch(17, 0, 0, 0), false);
});
