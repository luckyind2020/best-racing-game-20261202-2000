// Sunset Grand Prix — every tuning number and colour in one place.
// The world is a 3200x2000 circuit; the renderer shows a 1280x720 window of it
// through a camera that follows the player, so no rule depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A race is this many laps of the Sunset Loop. */
export const RACE_LAPS = 3;

/** Control points of the closed circuit, in world pixels. The spline through them
 *  is the racing line; the asphalt is a ribbon of TRACK_HALF_WIDTH either side. */
export const CONTROL = [
  [420, 1420], [480, 860], [880, 540], [1480, 430], [2080, 470],
  [2520, 680], [2790, 1080], [2640, 1500], [2220, 1680], [1820, 1520],
  [1520, 1780], [1100, 1820], [700, 1720],
];
export const TRACK_HALF_WIDTH = 118;
export const KERB_WIDTH = 16;

/** Boost pads sit on the two long straights; crossing one fires a short surge. */
export const BOOSTS = [
  { s: 0.16, seconds: 1.4, power: 260 },
  { s: 0.62, seconds: 1.4, power: 260 },
];

export const CAR = {
  length: 46,
  width: 24,
  /** Pixels per second at full throttle on tarmac. */
  topSpeed: 640,
  accel: 430,
  brake: 760,
  reverseTop: 190,
  /** Radians per second of steering at full lock and full grip. */
  steerRate: 2.9,
  /** How much speed bleeds off the racing line: grass drag per second. */
  offTrackDrag: 1.9,
  offTrackTop: 300,
};

/** The four cars on the grid: the player in sunset orange, three rivals. */
export const DRIVERS = [
  { name: 'YOU', colour: '#ff7a1a', dark: '#c85a08', skill: 1.0, offset: 0 },
  { name: 'NOVA', colour: '#22d3ee', dark: '#0e7490', skill: 0.97, offset: -46 },
  { name: 'VESPER', colour: '#f472b6', dark: '#be185d', skill: 0.94, offset: 46 },
  { name: 'ORION', colour: '#a3e635', dark: '#4d7c0f', skill: 0.9, offset: -20 },
];

export const PALETTE = {
  grass: '#2e7d32',
  grassDark: '#276b2b',
  grassLight: '#358a38',
  asphalt: '#3a3f47',
  asphaltDark: '#33373f',
  kerbRed: '#d43d2a',
  kerbWhite: '#f5f0e6',
  line: '#f5f0e6',
  startLine: '#111111',
  sky: '#1b1030',
  panel: 'rgba(12, 10, 26, 0.72)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#fff7ec',
  muted: '#c9b8a3',
  gold: '#ffc53d',
  boost: '#38e1ff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", system-ui, sans-serif';

/** Where the best lap and best race are kept between visits (this browser only). */
export const BEST_KEY = 'sunset-grand-prix.best';

/** Pixels per second shown as one km/h on the speed readout. */
export const KMH_PER_PX = 0.42;
