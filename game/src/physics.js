// Arcade car physics: one car is a point with a heading and a speed. Steering bites
// harder the faster the car goes (up to a point), grass drags, kerbs do not — the
// racing line is faster, the grass is slower, and that is the whole driving model.

import { CAR, TRACK_HALF_WIDTH } from './config.js';
import { nearestOnTrack, pointAt } from './track.js';

export function makeCar(driver, x, y, heading) {
  return {
    driver,
    x, y,
    heading,
    speed: 0,
    steer: 0,
    throttle: 0,
    brake: false,
    offTrack: false,
    boost: 0,
    boostCooldown: 0,
    /** Distance along the track at the last sample, for progress and lap math. */
    s: 0,
    lap: 1,
    /** Checkpoints passed this lap, in order; the start line only counts when all are hit. */
    sector: 0,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    /** Best single lap this race, seconds. */
    bestLap: 0,
    skidding: false,
    collided: 0,
    /** Where this car is in the race, for the position readout. */
    progress: 0,
  };
}

/** One fixed step of driving for a car whose controls are already set. */
export function stepCar(car, dt, track, world) {
  const wasOff = car.offTrack;
  const near = nearestOnTrack(track, car.x, car.y);
  car.s = near.s;
  car.offTrack = near.dist > TRACK_HALF_WIDTH - 6;
  if (car.offTrack && !wasOff) world.events.push({ type: 'offtrack', car });

  // Steering: full lock only bites with speed, and reverses when reversing.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 140);
  const grip = car.offTrack ? 0.62 : 1;
  car.heading += car.steer * CAR.steerRate * speedFactor * grip * dt * (car.speed >= 0 ? 1 : -1);
  car.skidding = Math.abs(car.steer) > 0.7 && Math.abs(car.speed) > 340 && !car.offTrack;

  // Throttle, brake and reverse.
  if (car.throttle > 0) {
    const top = car.offTrack ? CAR.offTrackTop : CAR.topSpeed * (car.driver.skill ?? 1);
    const boostTop = car.boost > 0 ? top + 150 : top;
    if (car.speed < boostTop) car.speed += CAR.accel * car.throttle * dt * (car.boost > 0 ? 1.35 : 1);
  }
  if (car.brake) {
    if (car.speed > 0) car.speed -= CAR.brake * dt;
    else car.speed -= CAR.accel * 0.55 * dt;
    if (car.speed < -CAR.reverseTop) car.speed = -CAR.reverseTop;
  }
  // Rolling drag, and much more of it on the grass.
  const drag = car.offTrack ? CAR.offTrackDrag : 0.22;
  car.speed -= car.speed * drag * dt;
  if (car.speed > 0 && car.speed < 4 && car.throttle <= 0) car.speed = 0;
  if (car.speed < 0 && car.speed > -4 && !car.brake) car.speed = 0;

  car.x += Math.cos(car.heading) * car.speed * dt;
  car.y += Math.sin(car.heading) * car.speed * dt;

  if (car.boost > 0) car.boost -= dt;
  if (car.boostCooldown > 0) car.boostCooldown -= dt;
  if (car.collided > 0) car.collided -= dt;

  // Boost pads: a ribbon across the track at a fixed distance along it.
  if (car.boostCooldown <= 0) {
    for (const pad of world.boosts) {
      const ds = Math.abs(((car.s - pad.s + track.length * 1.5) % track.length) - 0);
      const wrapped = Math.min(ds, track.length - ds);
      if (wrapped < 26 && Math.abs(near.lateral) < TRACK_HALF_WIDTH - 10) {
        car.boost = pad.seconds;
        car.boostCooldown = 3;
        car.speed += pad.power * 0.4;
        world.events.push({ type: 'boost', car });
        break;
      }
    }
  }
}

/** Push overlapping cars apart and trade a little speed: bumping costs momentum. */
export function resolveCollisions(cars, world) {
  const radius = 26;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= radius * 2 || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (radius * 2 - d) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      // The speed trade happens once, on first contact: while the cars stay
      // overlapped the push-apart above is what separates them, and charging
      // the penalty every step would pin both cars to a standstill.
      const fresh = a.collided <= 0 || b.collided <= 0;
      if (fresh) {
        const aSpeed = a.speed;
        const bSpeed = b.speed;
        a.speed = aSpeed * 0.92 + bSpeed * 0.08 - 14;
        b.speed = bSpeed * 0.92 + aSpeed * 0.08 - 14;
        world.events.push({ type: 'bump', car: a, other: b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
      a.collided = 0.25;
      b.collided = 0.25;
    }
  }
}

/** Where a car should aim to stay on the racing line: a point ahead, offset sideways. */
export function racingTarget(track, car, lookAhead, lateralOffset) {
  const target = pointAt(track, car.s, lookAhead);
  const nx = -Math.sin(target.heading);
  const ny = Math.cos(target.heading);
  return {
    x: target.x + nx * lateralOffset,
    y: target.y + ny * lateralOffset,
    heading: target.heading,
  };
}
