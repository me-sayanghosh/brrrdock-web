import test from 'node:test';
import assert from 'node:assert/strict';
import { canOpenDoor, clockText, countdownMessage, meetingBanner, MESSAGE_LIMIT, nextOccurrence, takeDue, treat, TREATS } from '../src/engine/events.js';

const at = (hours, minutes, day = 19) => new Date(2026, 11, day, hours, minutes).getTime();

test('the countdown speaks of one sleep and of the day itself', () => {
  assert.equal(countdownMessage(6), '6 sleeps until Christmas!');
  assert.equal(countdownMessage(1), 'Just 1 sleep until Christmas!');
  assert.equal(countdownMessage(0), 'Merry Christmas!');
});

test('a banner time that has passed means tomorrow', () => {
  const now = new Date(at(16, 0));
  assert.equal(nextOccurrence('17:30', now), at(17, 30));
  assert.equal(nextOccurrence('16:00', now), at(16, 0, 20));
  assert.equal(nextOccurrence('', now), null);
});

test('a due banner leaves the list, and a daily one moves to tomorrow', () => {
  const list = [{ at: at(9, 0), message: 'once' }, { at: at(9, 1), message: 'daily', daily: true }];
  assert.equal(takeDue(list, at(9, 2)).message, 'once');
  assert.equal(takeDue(list, at(9, 2)).message, 'daily');
  assert.equal(takeDue(list, at(9, 2)), null);
  assert.deepEqual(list.map((m) => m.at), [at(9, 1, 20)]);
});

test('a banner over an hour late is passed over', () => {
  const list = [{ at: at(9, 0), message: 'slept through' }];
  assert.equal(takeDue(list, at(11, 0)), null);
  assert.equal(list.length, 0);
});

test('a meeting is warned of once and announced once', () => {
  const events = [{ at: at(10, 0), title: 'Stand-up' }];
  assert.equal(meetingBanner(events, at(9, 54), 5, true), null);
  assert.equal(meetingBanner(events, at(9, 55), 5, true), 'Stand-up in 5 min');
  assert.equal(meetingBanner(events, at(9, 57), 5, true), null);
  assert.equal(meetingBanner(events, at(10, 0), 5, true), 'Stand-up is starting');
  assert.equal(meetingBanner(events, at(10, 1), 5, true), null);
});

test('a meeting keeps its name to itself when asked', () => {
  assert.equal(meetingBanner([{ at: at(10, 0), title: 'Review' }], at(9, 58), 5, false), 'Your meeting in 2 min');
});

test('every door holds a treat whose note fits a banner', () => {
  for (let day = 1; day <= 24; day++) {
    const { kind, message } = treat(day);
    assert.ok(TREATS[kind], `door ${day}`);
    if (message) assert.ok(message.length <= MESSAGE_LIMIT, message);
  }
});

test('December doors wait for their day', () => {
  const nineteenth = new Date(at(12, 0));
  assert.ok(canOpenDoor(19, nineteenth));
  assert.ok(!canOpenDoor(20, nineteenth));
  assert.ok(canOpenDoor(24, new Date(2026, 5, 1)));
  assert.ok(!canOpenDoor(25, nineteenth));
});

test('the timer reads as minutes and seconds', () => {
  assert.equal(clockText(1500), '25:00');
  assert.equal(clockText(61.9), '1:01');
});
