import type {
  CapsuleParty,
  CapsulePreset,
  CapsuleRing,
  CapsuleTitle,
  CapsuleWhirl,
} from './types';

const larsiaMap = {
  name: 'LarsianDesert',
  focus: 'Larsia',
  scale: 2,
  brightness: 1,
};

const larsiaGear = { levelRange: [18, 30] as [number, number] };

const carrinaMap = {
  name: 'Carrina',
  // the castle is already in the title, so the map shows the river crossing instead
  focus: 'Forgotten Bridge',
  scale: 2,
  brightness: 0.8,
};

// two crossed outer orbits around a smaller flat one; tilt[0] fattens each ellipse, tilt[1] rolls it
const atomRings = (radius: number, items: number): CapsuleRing[] => [
  { radius, items, tilt: [8, 22] },
  { radius, items, tilt: [8, -22] },
  { radius: radius * 0.6, items: Math.round(items * 0.6), tilt: [-4, 0] },
];

const gyroWhirl = (
  rings: CapsuleRing[],
  overrides: Partial<CapsuleWhirl> = {},
): CapsuleWhirl => ({
  gear: larsiaGear,
  rings,
  cameraTilt: 20,
  tumble: 4,
  itemScale: 1,
  backBrightness: 0.4,
  perspective: 1800,
  clearRadius: 80,
  ...overrides,
});

const crossRings = (
  radius: number,
  items: number,
  roll = 22,
): CapsuleRing[] => [
  { radius, items, tilt: [8, roll] },
  { radius, items, tilt: [8, -roll] },
];

const title = (pixelSize: number, y = 0.04): CapsuleTitle => ({
  text: 're:Form Kingdom',
  pixelSize,
  x: 0.5,
  y,
  color: '#f6e7c8',
  outline: '#2b1a10',
  outlineWidth: 1,
});

// the Duchy's castle node beside the name
const carrinaTitle = (pixelSize: number, iconScale: number, y = 0.04) => ({
  ...title(pixelSize, y),
  icon: {
    map: 'Carrina',
    node: 'Duchy of Carrina',
    scale: iconScale,
    gap: pixelSize * 3,
  },
});

const carrinaVersus = (spacing: number, scale = 2) =>
  versus(spacing, scale, ['Goblin Warrior', 'Orc Smasher']);

const versus = (
  spacing: number,
  scale = 2,
  monsters = ['Akroki Swashbuckler', 'Akroki Mage'],
): CapsuleParty => ({
  heroes: ['Warrior', 'Ranger', 'Magician', 'Healer'],
  monsters,
  scale,
  layout: 'versus',
  groundY: 0.95,
  spacing,
});

// the store header and library header are the same size and art
const carrinaHeader: CapsulePreset = {
  size: 'header',
  seed: 9,
  map: carrinaMap,
  party: carrinaVersus(90),
  title: carrinaTitle(3, 1),
};

export const CAPSULE_PRESETS: Record<string, CapsulePreset> = {
  gyro: {
    size: 'main',
    seed: 9,
    map: larsiaMap,
    whirl: gyroWhirl(atomRings(480, 34)),
    party: versus(120),
    title: title(4),
  },

  // two wide orbits crossing behind Larsia
  'gyro-cross': {
    size: 'main',
    seed: 14,
    map: larsiaMap,
    whirl: gyroWhirl(crossRings(470, 40)),
    party: versus(120),
    title: title(4),
  },

  // heroes along the bottom with the Akroki flanking them
  'gyro-line': {
    size: 'main',
    seed: 3,
    map: larsiaMap,
    whirl: gyroWhirl(atomRings(480, 34)),
    party: {
      heroes: ['Warrior', 'Ranger', 'Magician', 'Healer'],
      monsters: ['Akroki Swashbuckler', 'Akroki Vanguard', 'Akroki Mage'],
      scale: 2,
      layout: 'line',
      groundY: 0.96,
      spacing: 120,
      centerGap: 40,
    },
    title: title(4),
  },

  'gyro-header': {
    size: 'header',
    seed: 9,
    map: larsiaMap,
    whirl: gyroWhirl(crossRings(380, 24)),
    party: versus(90),
    title: title(3),
  },

  'gyro-vertical': {
    size: 'vertical',
    seed: 5,
    map: larsiaMap,
    whirl: gyroWhirl(crossRings(330, 28, 30), { cameraTilt: 34 }),
    party: {
      heroes: ['Warrior', 'Ranger', 'Magician', 'Healer'],
      monsters: ['Akroki Swashbuckler', 'Akroki Mage'],
      scale: 2,
      layout: 'line',
      groundY: 0.96,
      spacing: 110,
      centerGap: 30,
    },
    title: title(3),
  },

  'gyro-small': {
    size: 'small',
    seed: 2,
    // sprites can't shrink below 1x, so this size keeps the map zoomed out and the gear sparse
    map: { ...larsiaMap, scale: 1 },
    whirl: gyroWhirl(crossRings(250, 9, 10), { clearRadius: 40 }),
    party: versus(55, 1),
    title: title(2, 0.05),
  },

  // Steam asset names; the player's home duchy with Carrina's goblins and orcs, and no gear whirl
  'main-capsule': {
    size: 'main',
    seed: 14,
    map: carrinaMap,
    party: carrinaVersus(120),
    title: carrinaTitle(4, 1),
  },

  'header-capsule': carrinaHeader,
  'library-header-capsule': carrinaHeader,

  // no party, and no icon since the title only fits alone at 2px squares
  'small-capsule': {
    size: 'small',
    seed: 2,
    map: { ...carrinaMap, scale: 1 },
    title: title(2, 0.05),
  },

  'vertical-capsule': {
    size: 'vertical',
    seed: 5,
    map: carrinaMap,
    party: { ...carrinaVersus(110), layout: 'line', centerGap: 30 },
    title: carrinaTitle(3, 1),
  },

  'library-capsule': {
    size: 'library',
    seed: 5,
    map: carrinaMap,
    party: { ...carrinaVersus(90), layout: 'line', centerGap: 20 },
    title: carrinaTitle(2, 1),
  },

  // Steam draws the library logo over this, so it has no title
  'library-hero': {
    size: 'hero',
    seed: 14,
    map: { ...carrinaMap, scale: 3 },
    party: { ...carrinaVersus(200, 3), groundY: 0.97 },
  },

  'library-logo': {
    size: 'logo',
    seed: 1,
    title: carrinaTitle(5, 3, 0.4),
    trim: true,
  },

  'page-background': {
    size: 'background',
    seed: 1,
    map: { ...carrinaMap, brightness: 0.45 },
  },
};
