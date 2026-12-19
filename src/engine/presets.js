// The app's eight built-in scenes, with the same numbers (SnowCore/Settings.swift).

const base = () => ({
  snow: { enabled: true, style: 'mixed', amount: 250, size: 3.5, speed: 1, wind: 0.15, gusts: true, opacity: 0.9, piles: true, pileDepth: 18, pointerSweeps: true, buildUp: 1 },
  lights: { enabled: true, style: 'classic', palette: 'multicolor', pattern: 'twinkle', size: 1, spacing: 42, speed: 1, glow: 0.7, sag: 0.5, top: true, bottom: false, left: false, right: false },
  friends: { santa: true, santaFlies: true, presents: true, santaEveryMinutes: 4, penguins: 3, snowman: true, tree: true, elves: true },
});

const scene = (name, summary, snow = {}, lights = {}, friends = {}) => {
  const s = base();
  Object.assign(s.snow, snow);
  Object.assign(s.lights, lights);
  Object.assign(s.friends, friends);
  return { name, summary, settings: s };
};

export const SCENES = [
  scene('Classic Christmas', 'Coloured bulbs, a tree and a snowman.'),
  scene('Cozy Cabin', 'Warm lanterns and soft, slow snow.',
    { style: 'soft', amount: 140, speed: 0.7, wind: 0.05, gusts: false },
    { style: 'lantern', palette: 'gold', pattern: 'fade', spacing: 62, speed: 0.6, glow: 1, sag: 0.8 },
    { snowman: false, penguins: 1 }),
  scene('Winter Wonderland', 'Icicle lights and big crystal flakes.',
    { style: 'crystal', amount: 320, size: 5, speed: 0.8, pileDepth: 30 },
    { style: 'icicle', palette: 'ice', spacing: 22, sag: 0.3 }),
  scene('Candy Cane', 'Striped canes, red and white.', {},
    { style: 'cane', palette: 'candyCane', pattern: 'alternate', spacing: 40 }),
  scene('Blizzard', 'Driving snow. The elves are busy.',
    { amount: 900, speed: 2, wind: 0.8, size: 3, pileDepth: 40 },
    { palette: 'redGreen', pattern: 'chase' },
    { penguins: 6 }),
  scene("Santa's Night", 'Gold stars. Santa comes every minute.',
    { amount: 180, speed: 0.8, buildUp: 1.8 },
    { style: 'star', palette: 'gold', pattern: 'chase', spacing: 48 },
    { santaEveryMinutes: 1, penguins: 4 }),
  scene('Bauble Garland', 'Glass baubles and presents.',
    { style: 'soft', amount: 180 },
    { style: 'bauble', spacing: 46, sag: 0.9 },
    { snowman: false }),
  scene('Quiet Workday', 'A little snow, nothing in the way.',
    { amount: 60, size: 2.5, speed: 0.6, opacity: 0.6, piles: false, gusts: false },
    { style: 'fairy', palette: 'gold', pattern: 'steady', size: 0.8, glow: 0.4, spacing: 40 },
    { santa: false, penguins: 1, snowman: false, tree: false, elves: false }),
];

/** A fresh, editable copy of a scene's settings. */
export const settingsFor = (name) => structuredClone((SCENES.find((s) => s.name === name) ?? SCENES[0]).settings);
