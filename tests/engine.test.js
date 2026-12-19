import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLedges, subtract, FLOOR, DOCK } from '../src/engine/ledges.js';
import { SnowField, COLUMN } from '../src/engine/snow.js';
import { Friends } from '../src/engine/friends.js';
import { settingsFor, SCENES } from '../src/engine/presets.js';

const WIDTH = 1200;
const HEIGHT = 700;
const win = (id, x, y, w = 320, h = 200) => ({ id, x, y, w, h });
const dock = { x0: 400, x1: 800, y: 628, bottom: 692 };
const ledgesFor = (options = {}) => computeLedges({ width: WIDTH, height: HEIGHT, windows: [win(1, 100, 200)], dock, ...options });
const snow = () => settingsFor('Classic Christmas').snow;
const total = (field, id) => field.piles.get(id).heights.reduce((a, b) => a + b, 0);
const run = (field, seconds, settings, ledges) => {
  for (let i = 0; i < seconds * 30; i++) field.step(1 / 30, settings, ledges(), null);
};
const fresh = () => {
  const field = new SnowField();
  field.resize(WIDTH, HEIGHT);
  return field;
};

test('subtract cuts a span out of another', () => {
  assert.deepEqual(subtract([2, 4], [0, 10]), [[0, 2], [4, 10]]);
  assert.deepEqual(subtract([0, 10], [2, 4]), []);
  assert.deepEqual(subtract([20, 30], [0, 10]), [[0, 10]]);
});

test('a window in front hides the top of one behind it', () => {
  const ledges = computeLedges({ width: WIDTH, height: HEIGHT, windows: [win(2, 250, 150), win(1, 100, 200)] });
  assert.deepEqual(ledges.find((l) => l.id === 1).visible, [[100, 250]]);
});

test('drifts build on the window, the Dock and the floor, and never past their limit', () => {
  const field = fresh();
  run(field, 90, snow(), ledgesFor);
  for (const id of [1, DOCK, FLOOR]) assert.ok(total(field, id) > 100, `ledge ${id} is bare`);
  for (const pile of field.piles.values()) {
    for (const height of pile.heights) assert.ok(height >= 0 && height <= snow().pileDepth * 1.6 + 1 && Number.isFinite(height));
  }
});

test('dragging a window tips its snow off; a slip does not', () => {
  const field = fresh();
  field.step(0.03, snow(), ledgesFor(), null);
  field.lay(1, 14);
  const before = total(field, 1);
  field.step(0.03, snow(), ledgesFor({ windows: [win(1, 105, 200)], dragged: true }), null);
  assert.ok(total(field, 1) > before * 0.9, 'a 5 point slip shook it off');
  field.step(0.03, snow(), ledgesFor({ windows: [win(1, 160, 200)], dragged: true }), null);
  assert.ok(total(field, 1) < before * 0.1, 'a real drag kept the snow');
  assert.ok(field.loose.length > 5, 'nothing is falling');
});

test('the Dock takes the drift up with it and sets it down again', () => {
  const field = fresh();
  const quiet = { ...snow(), amount: 0 };
  const hidden = () => ledgesFor({ dock: null });
  field.step(0.03, quiet, hidden(), null);
  field.lay(FLOOR, 12);
  const middle = Math.floor(600 / COLUMN);
  const depth = field.piles.get(FLOOR).heights[middle];
  field.step(0.03, quiet, ledgesFor(), null);
  assert.ok(Math.abs(field.depth(DOCK, 600) - depth) < 2, 'the Dock came up bare');
  assert.equal(field.piles.get(FLOOR).heights[middle], 0);
  field.step(0.03, quiet, hidden(), null);
  assert.ok(!field.piles.has(DOCK));
  assert.ok(Math.abs(field.depth(FLOOR, 600) - depth) < 2, 'the drift was lost on the way down');
});

test('closing a window forgets its pile, and turning snow off clears everything', () => {
  const field = fresh();
  field.step(0.03, snow(), ledgesFor(), null);
  field.step(0.03, snow(), ledgesFor({ windows: [] }), null);
  assert.ok(!field.piles.has(1));
  field.step(0.03, { ...snow(), enabled: false }, ledgesFor(), null);
  assert.equal(field.piles.size, 0);
  assert.equal(field.flakes.length, 0);
});

test('the snow timer raises the floor to the depth asked', () => {
  const field = fresh();
  field.step(0.03, snow(), ledgesFor(), null);
  field.raise(FLOOR, 24);
  assert.ok(field.depth(FLOOR, 200) >= 23.9);
});

test('elves visit the deep snow, clear some of it and go home', () => {
  const field = fresh();
  const friends = new Friends();
  const settings = { santa: false, penguins: 0, elves: false };
  const quiet = { ...snow(), amount: 0 };
  field.step(0.03, quiet, ledgesFor(), null);
  for (const id of [1, DOCK, FLOOR]) field.lay(id, 20);
  const before = [1, DOCK, FLOOR].map((id) => total(field, id));
  assert.equal(friends.sendElves(ledgesFor(), field, WIDTH), 3);
  for (let i = 0; i < 40 * 30; i++) {
    field.step(1 / 30, quiet, ledgesFor(), null);
    friends.step(1 / 30, settings, ledgesFor(), field, WIDTH, HEIGHT);
  }
  [1, DOCK, FLOOR].forEach((id, i) => assert.ok(total(field, id) < before[i], `ledge ${id} was not touched`));
  assert.equal(friends.elves.length, 0, 'an elf never left');
});

test('an elf leaves if its window is closed', () => {
  const field = fresh();
  const friends = new Friends();
  field.step(0.03, snow(), ledgesFor(), null);
  field.lay(1, 20);
  friends.sendElves(ledgesFor(), field, WIDTH);
  friends.step(1 / 30, { santa: false, penguins: 0, elves: false }, ledgesFor({ windows: [] }), field, WIDTH, HEIGHT);
  assert.ok(friends.elves.every((e) => e.ledge !== 1));
});

test('Santa crosses the screen and is gone', () => {
  const field = fresh();
  const friends = new Friends();
  friends.sendSanta({ message: 'Lunch time' });
  assert.ok(friends.santaIsOut && friends.sleigh.flying);
  for (let i = 0; i < 20 * 30; i++) friends.step(1 / 30, { santa: false, penguins: 0, elves: false }, ledgesFor(), field, WIDTH, HEIGHT);
  assert.ok(!friends.santaIsOut);
});

test('the sleigh and each reindeer climb the Dock only when they reach it', () => {
  const field = fresh();
  const friends = new Friends();
  const settings = { santa: false, penguins: 0, elves: false };
  friends.sendSanta();
  const seen = [];
  for (let i = 0; i < 20 * 30 && friends.santaIsOut; i++) {
    friends.step(1 / 30, settings, ledgesFor(), field, WIDTH, HEIGHT);
    if (friends.sleigh?.team) seen.push({ x: friends.sleigh.x, team: friends.sleigh.team });
  }
  const at = (x) => seen.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).team;
  assert.equal(at(300)[0], HEIGHT, 'the sleigh left the floor before the Dock');
  assert.equal(at(300)[3], dock.y, 'the lead reindeer is not on the Dock');
  assert.equal(at(600)[0], dock.y, 'the sleigh is not on the Dock');
  assert.equal(at(720)[3], HEIGHT, 'the lead reindeer never stepped down');
  assert.equal(at(720)[0], dock.y, 'the sleigh dropped early and cut through the Dock');
});

test('every scene names values the page can draw', () => {
  assert.equal(SCENES.length, 8);
  const a = settingsFor('Blizzard');
  a.snow.amount = 1;
  assert.equal(settingsFor('Blizzard').snow.amount, 900, 'editing a copy changed the scene');
});
