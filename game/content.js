// EMBERFALL — static content data. No logic lives here, only names,
// numbers and lines the game reads. Everything below is original.
export const SHIP = {
  name: 'SV Pyrelight',
  captain: 'Ilsa Marek',
  home: 'Emberhold Station',
};

export const RELICS = ['Cinder Heart', 'Choir Bell', 'Lantern Wick', 'Grave Key'];

export const CREW = [
  { name: 'Ilsa Marek', role: 'Captain', note: 'Flies by instinct and grudges.' },
  { name: 'Dun Okafor', role: 'Engineer', note: 'Keeps the old drive singing.' },
  { name: 'Sable Voss', role: 'Xenobotanist', note: 'Reads spores like scripture.' },
];

export const OBJECTIVES = [
  { id: 'chart', text: 'Chart 6 worlds', target: 6 },
  { id: 'relics', text: 'Recover 4 Cinder Relics', target: 4 },
  { id: 'spores', text: 'Gather 40 spores', target: 40 },
  { id: 'home', text: 'Dock at Emberhold before Sol 14', target: 1 },
];

// x, y are fractions of the star-chart canvas. r is the drawn radius in px.
export const WORLDS = [
  {
    id: 'emberhold', name: 'Emberhold Station', kind: 'Home Beacon',
    x: 0.13, y: 0.80, r: 30, color: '#ffd76a', ring: false,
    desc: 'The last lit window in the Veil. Fuel, repairs and a warm bunk.',
    survey: 'Home beacon steady. Docking ring open, tanks full.',
    yields: { fuel: 0, data: 0, spores: 0 }, relic: null, hazard: null,
  },
  {
    id: 'pyre', name: 'Pyre', kind: 'Ash Sea',
    x: 0.34, y: 0.62, r: 44, color: '#ff8a3c', ring: true,
    desc: 'A sea of slow ash under a thin sky. It rains warm grey snow.',
    survey: 'Ash seas mapped. Glass dunes hold old landing skids.',
    yields: { fuel: 12, data: 22, spores: 4 }, relic: null, hazard: null,
  },
  {
    id: 'ashen-choir', name: 'Ashen Choir', kind: 'Crystal Choir',
    x: 0.58, y: 0.30, r: 38, color: '#b78cff', ring: false,
    desc: 'Crystal spires hum one low note each, day and night, in turn.',
    survey: 'Choir tones recorded. The third spire answers back.',
    yields: { fuel: 6, data: 24, spores: 8 }, relic: null, hazard: null,
  },
  {
    id: 'vermilion-deep', name: 'Vermilion Deep', kind: 'Crimson Ocean',
    x: 0.80, y: 0.50, r: 52, color: '#e14b5a', ring: true,
    desc: 'A red ocean that never stills. Something large moves under it.',
    survey: 'Crimson currents charted. The deep thing kept its distance.',
    yields: { fuel: 10, data: 20, spores: 6 }, relic: null, hazard: 'Acid squalls',
  },
  {
    id: 'hollow-ember', name: 'Hollow Ember', kind: 'Hollow World',
    x: 0.47, y: 0.82, r: 40, color: '#ff6b35', ring: false,
    desc: 'A planet with nothing inside but an old warm dark — and a heart.',
    survey: 'Hollow core sounded. The Cinder Heart ticks like a clock.',
    yields: { fuel: 8, data: 26, spores: 2 }, relic: 'Cinder Heart', hazard: null,
  },
  {
    id: 'sable-garden', name: 'Sable Garden', kind: 'Bio Garden',
    x: 0.24, y: 0.30, r: 46, color: '#4de3c2', ring: false,
    desc: 'Black soil, bright moss, spores drifting up like slow fireworks.',
    survey: 'Garden catalogued. Spore count highest in the Veil.',
    yields: { fuel: 4, data: 18, spores: 18 }, relic: null, hazard: null,
  },
  {
    id: 'last-lantern', name: 'Last Lantern', kind: 'Lighthouse World',
    x: 0.86, y: 0.26, r: 36, color: '#ffe9a8', ring: true,
    desc: 'A lighthouse nobody built, sweeping a beam over empty dark.',
    survey: 'Beam timed. The Lantern Wick burns inside the lamp room.',
    yields: { fuel: 8, data: 24, spores: 2 }, relic: 'Lantern Wick', hazard: null,
  },
  {
    id: 'grave-orbit', name: 'Grave Orbit', kind: 'Derelict Ring',
    x: 0.66, y: 0.84, r: 42, color: '#9aa7bd', ring: true,
    desc: 'A ring of dead ships, holding formation around a cold sun.',
    survey: 'Wrecks logged. The Grave Key still turns in its lock.',
    yields: { fuel: 14, data: 20, spores: 0 }, relic: 'Grave Key', hazard: 'Debris shear',
  },
  {
    id: 'thistledown', name: 'Thistledown', kind: 'Spore Drift',
    x: 0.40, y: 0.14, r: 32, color: '#a8e6a1', ring: false,
    desc: 'A soft world of drifting seed-light. Breathe in and dream.',
    survey: 'Drift sampled. The seeds spell nothing, twice.',
    yields: { fuel: 2, data: 18, spores: 14 }, relic: null, hazard: null,
  },
  {
    id: 'wicksong', name: 'Wicksong', kind: 'Storm World',
    x: 0.88, y: 0.74, r: 48, color: '#7fb2ff', ring: false,
    desc: 'Storms sing through the clouds here, and the lightning keeps time.',
    survey: 'Storm song transcribed. The Choir Bell rings in the thunder.',
    yields: { fuel: 6, data: 22, spores: 4 }, relic: 'Choir Bell', hazard: 'Ion storm',
  },
];

export const LOG_OPENING = [
  'SOL 1 · Departed Emberhold. The Veil is dark and the charts are blank.',
  'SOL 1 · Orders: chart 6 worlds, recover 4 Cinder Relics, come home.',
  'SOL 1 · Voss: “If the spores start spelling my name, wake me.”',
];

export const CHART_LINES = {
  pyre: 'SOL 2 · Charted Pyre — ash seas under grey snow, +22 data.',
  'sable-garden': 'SOL 3 · Charted Sable Garden — bright moss, spores everywhere, +18 data.',
  'thistledown': 'SOL 3 · Charted Thistledown — seed-light on the wind, +18 data.',
  'ashen-choir': 'SOL 4 · Charted Ashen Choir — three spires, one low note, +24 data.',
  'hollow-ember': 'SOL 5 · Charted Hollow Ember — the Heart ticks like a clock, +26 data.',
  'vermilion-deep': 'SOL 5 · Charted Vermilion Deep — red ocean, deep thing, +20 data.',
  'grave-orbit': 'SOL 6 · Charted Grave Orbit — dead ships in formation, +20 data.',
  wicksong: 'SOL 6 · Charted Wicksong — lightning keeps the time, +22 data.',
  'last-lantern': 'SOL 7 · Charted Last Lantern — a beam over empty dark, +24 data.',
  emberhold: 'SOL 7 · Emberhold beacon steady. Home is still lit.',
};

export const FLAVOR = {
  window: 'SOL 1 – 14',
  region: 'the Cinder Veil',
  mission: 'Chart 6 worlds, recover 4 Cinder Relics, bring them home to Emberhold.',
};
