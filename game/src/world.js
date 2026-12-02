// The race itself: the state machine (title → countdown → racing → finished),
// lap and sector tracking, positions, particles, and the best times that persist
// between visits. The renderer only draws what this file decides.

import { BEST_KEY, BOOSTS, CAR, DRIVERS, RACE_LAPS, STEP, TRACK_HALF_WIDTH } from './config.js';
import { buildTrack, nearestOnTrack, pointAt } from './track.js';
import { makeCar, resolveCollisions, stepCar } from './physics.js';
import { driveAI } from './ai.js';
import { mulberry32 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

/** Eight sectors around the loop; the start line only counts a lap after all eight. */
const SECTORS = 8;

export function makeWorld(seed) {
  const rng = mulberry32(seed);
  const track = buildTrack();
  const world = {
    seed,
    rng,
    track,
    screen: SCREEN_TITLE,
    cars: [],
    particles: [],
    skidMarks: [],
    events: [],
    time: 0,
    countdown: 0,
    countdownStep: -1,
    raceTime: 0,
    raceStarted: false,
    raceOver: false,
    boosts: BOOSTS.map((b) => ({ s: b.s * track.length, seconds: b.seconds, power: b.power })),
    best: loadBest(),
    message: '',
    messageUntil: 0,
    results: null,
    camera: { x: 0, y: 0, zoom: 1 },
    finishFlash: 0,
  };
  resetGrid(world);
  return world;
}

function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return { lap: 0, race: 0 };
    const parsed = JSON.parse(raw);
    return { lap: parsed.lap || 0, race: parsed.race || 0 };
  } catch {
    return { lap: 0, race: 0 };
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Private mode or no storage: the race still counts, it just is not kept.
  }
}

/** Line the four cars up on the grid, two by two, behind the start line. */
export function resetGrid(world) {
  const { track } = world;
  const start = pointAt(track, 0, 0);
  const back = pointAt(track, 0, -70);
  const spots = [
    { s: -40, lateral: -52 },
    { s: -40, lateral: 52 },
    { s: -110, lateral: -52 },
    { s: -110, lateral: 52 },
  ];
  world.cars = DRIVERS.map((driver, i) => {
    const spot = spots[i];
    const p = pointAt(track, 0, spot.s);
    const nx = -Math.sin(p.heading);
    const ny = Math.cos(p.heading);
    const car = makeCar(driver, p.x + nx * spot.lateral, p.y + ny * spot.lateral, p.heading);
    car.s = ((spot.s % track.length) + track.length) % track.length;
    car.lapStart = 0;
    return car;
  });
  world.particles = [];
  world.skidMarks = [];
  world.events = [];
  world.time = 0;
  world.raceTime = 0;
  world.raceStarted = false;
  world.raceOver = false;
  world.results = null;
  world.screen = SCREEN_TITLE;
  world.countdown = 0;
  world.countdownStep = -1;
  world.camera.x = start.x;
  world.camera.y = start.y;
  world.camera.zoom = 1;
  void back;
}

/** The title screen's slow camera drift over the start straight. */
export function idleCamera(world, dt) {
  world.time += dt;
  const start = pointAt(world.track, 0, 120 + Math.sin(world.time * 0.12) * 220);
  world.camera.x += (start.x - world.camera.x) * Math.min(1, dt * 0.8);
  world.camera.y += (start.y - world.camera.y) * Math.min(1, dt * 0.8);
  world.camera.zoom += (0.9 - world.camera.zoom) * Math.min(1, dt * 0.8);
}

export function startCountdown(world) {
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = 3.6;
  world.countdownStep = 4;
  world.events.push({ type: 'countdown', step: 3 });
}

function beginRace(world) {
  world.screen = SCREEN_RACE;
  world.raceStarted = true;
  world.raceTime = 0;
  for (const car of world.cars) {
    car.lapStart = 0;
    car.lapTimes = [];
    car.bestLap = 0;
    car.sector = 0;
    car.lap = 1;
    car.finished = false;
  }
  world.events.push({ type: 'go' });
}

function sectorOf(world, s) {
  return Math.min(SECTORS - 1, Math.floor((s / world.track.length) * SECTORS));
}

/** A car crossed the start line: count the lap only if it drove the whole loop. */
function crossedLine(world, car, prevS) {
  if (prevS > world.track.length * 0.9 && car.s < world.track.length * 0.1 && car.sector === SECTORS - 1) {
    const lapTime = world.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = world.raceTime;
    car.sector = 0;
    car.lap += 1;
    if (car.driver.name === 'YOU') {
      world.events.push({ type: 'lap', car, lap: car.lap, lapTime });
      if (car.lap > RACE_LAPS) finishCar(world, car);
      else if (car.lap === RACE_LAPS) {
        world.message = 'FINAL LAP';
        world.messageUntil = world.time + 2.5;
      }
    } else if (car.lap > RACE_LAPS) {
      finishCar(world, car);
    }
    return true;
  }
  return false;
}

function finishCar(world, car) {
  car.finished = true;
  car.finishTime = world.raceTime;
  world.events.push({ type: 'finished', car });
  if (car.driver.name === 'YOU') {
    world.raceOver = true;
    world.finishFlash = 1;
    const playerTime = car.finishTime;
    if (!world.best.race || playerTime < world.best.race) world.best.race = playerTime;
    if (car.bestLap && (!world.best.lap || car.bestLap < world.best.lap)) world.best.lap = car.bestLap;
    saveBest(world.best);
    burstConfetti(world, car.x, car.y);
    world.results = buildResults(world);
    world.screen = SCREEN_FINISH;
  }
}

function buildResults(world) {
  const order = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return order.map((car, i) => ({
    place: i + 1,
    name: car.driver.name,
    colour: car.driver.colour,
    time: car.finished ? car.finishTime : 0,
    lap: Math.min(car.lap, RACE_LAPS),
    bestLap: car.bestLap,
    isPlayer: car.driver.name === 'YOU',
  }));
}

/** Rank every car by total progress: laps done plus distance along the current lap. */
export function updatePositions(world) {
  for (const car of world.cars) {
    const lapsDone = Math.min(car.lap - 1, RACE_LAPS);
    car.progress = lapsDone * world.track.length + (car.finished ? world.track.length : car.s);
  }
  const order = [...world.cars].sort((a, b) => b.progress - a.progress);
  order.forEach((car, i) => { car.position = i + 1; });
}

export function playerCar(world) {
  return world.cars[0];
}

function burstConfetti(world, x, y) {
  const colours = ['#ffc53d', '#ff7a1a', '#22d3ee', '#f472b6', '#a3e635', '#ffffff'];
  for (let i = 0; i < 160; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const speed = 120 + world.rng() * 420;
    world.particles.push({
      kind: 'confetti',
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 160,
      life: 1.6 + world.rng() * 1.2,
      maxLife: 2.8,
      size: 4 + world.rng() * 5,
      colour: colours[i % colours.length],
      spin: world.rng() * 9 - 4.5,
      angle: world.rng() * Math.PI,
    });
  }
}

function spawnExhaust(world, car, dt) {
  if (Math.abs(car.speed) < 120) return;
  const backX = car.x - Math.cos(car.heading) * 26;
  const backY = car.y - Math.sin(car.heading) * 26;
  if (world.rng() < dt * 22) {
    world.particles.push({
      kind: 'smoke',
      x: backX + (world.rng() - 0.5) * 10,
      y: backY + (world.rng() - 0.5) * 10,
      vx: -Math.cos(car.heading) * 40 + (world.rng() - 0.5) * 30,
      vy: -Math.sin(car.heading) * 40 + (world.rng() - 0.5) * 30,
      life: 0.5 + world.rng() * 0.4,
      maxLife: 0.9,
      size: 5 + world.rng() * 6,
      colour: car.offTrack ? '#8a6f4d' : '#9aa0aa',
      spin: 0,
      angle: 0,
    });
  }
  if (car.skidding && world.rng() < dt * 40) {
    world.particles.push({
      kind: 'smoke',
      x: backX,
      y: backY,
      vx: (world.rng() - 0.5) * 60,
      vy: (world.rng() - 0.5) * 60,
      life: 0.35,
      maxLife: 0.35,
      size: 7,
      colour: '#d7dbe0',
      spin: 0,
      angle: 0,
    });
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.6 * dt;
    p.vy *= 1 - 1.6 * dt;
    if (p.kind === 'confetti') p.vy += 320 * dt;
    p.angle += (p.spin || 0) * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.particles.length > 500) world.particles.splice(0, world.particles.length - 500);
}

/** One fixed step of the race. `controls` is the player's input for this step. */
export function stepWorld(world, controls, dt = STEP) {
  world.events = [];
  if (world.screen === SCREEN_TITLE) {
    idleCamera(world, dt);
    return;
  }
  if (world.screen === SCREEN_COUNTDOWN) {
    world.countdown -= dt;
    const step = Math.ceil(world.countdown);
    if (step !== world.countdownStep && step >= 0) {
      world.countdownStep = step;
      world.events.push({ type: 'countdown', step });
    }
    if (world.countdown <= 0) beginRace(world);
    return;
  }
  if (world.screen === SCREEN_FINISH) {
    stepParticles(world, dt);
    if (world.finishFlash > 0) world.finishFlash = Math.max(0, world.finishFlash - dt * 0.6);
    return;
  }

  // Racing.
  world.time += dt;
  world.raceTime += dt;
  const player = world.cars[0];
  player.steer = controls.steer;
  player.throttle = controls.throttle;
  player.brake = controls.brake;

  for (let i = 1; i < world.cars.length; i += 1) {
    driveAI(world.cars[i], world.track, dt, world.cars);
  }
  for (const car of world.cars) {
    const prevS = car.s;
    stepCar(car, dt, world.track, world);
    // The lap counts at the line, before the sector resets: crossedLine reads
    // car.sector, so it must run before the sector below advances past it.
    crossedLine(world, car, prevS);
    // Sectors advance in order; a car that cuts the loop cannot lap.
    const sector = sectorOf(world, car.s);
    if (sector === (car.sector + 1) % SECTORS) car.sector = sector;
    spawnExhaust(world, car, dt);
    if (car.skidding) {
      const backX = car.x - Math.cos(car.heading) * 24;
      const backY = car.y - Math.sin(car.heading) * 24;
      world.skidMarks.push({ x: backX, y: backY, heading: car.heading, life: 4 });
    }
  }
  resolveCollisions(world.cars, world);
  updatePositions(world);

  for (const mark of world.skidMarks) mark.life -= dt;
  world.skidMarks = world.skidMarks.filter((m) => m.life > 0);
  if (world.skidMarks.length > 900) world.skidMarks.splice(0, world.skidMarks.length - 900);
  stepParticles(world, dt);

  // Speed lines and camera: the camera chases the player and pulls back at speed.
  const zoomTarget = 1.05 - Math.min(0.22, Math.abs(player.speed) / CAR.topSpeed * 0.22);
  const aheadX = player.x + Math.cos(player.heading) * 90;
  const aheadY = player.y + Math.sin(player.heading) * 90;
  world.camera.x += (aheadX - world.camera.x) * Math.min(1, dt * 4.5);
  world.camera.y += (aheadY - world.camera.y) * Math.min(1, dt * 4.5);
  world.camera.zoom += (zoomTarget - world.camera.zoom) * Math.min(1, dt * 2.5);
  if (world.finishFlash > 0) world.finishFlash = Math.max(0, world.finishFlash - dt * 0.6);
  if (world.message && world.time > world.messageUntil) world.message = '';
}

/** Human time: m:ss.t */
export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

/** Speed in km/h for the readout. */
export function kmh(speed) {
  return Math.round(Math.abs(speed) * 0.42);
}
