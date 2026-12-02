// The three rivals: each one chases a point ahead on the racing line, lifts for
// sharp corners, and never quite drives the perfect line — that is what makes them
// beatable, and what makes the race feel like a race.

import { CAR } from './config.js';
import { curvatureAhead } from './track.js';
import { racingTarget } from './physics.js';

/** How far ahead each rival looks, in pixels: braver drivers look further. */
const LOOKAHEAD = 150;

function angleTo(car, tx, ty) {
  let d = Math.atan2(ty - car.y, tx - car.x) - car.heading;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/** Set one AI car's controls for this step. `skill` scales its top speed and nerve. */
export function driveAI(car, track, dt, others = []) {
  const skill = car.driver.skill ?? 1;
  const look = LOOKAHEAD + 40 * skill;
  // Overtaking: if a car is right in front, aim around it instead of into it.
  let avoid = 0;
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const forward = dx * Math.cos(car.heading) + dy * Math.sin(car.heading);
    const lateral = -dx * Math.sin(car.heading) + dy * Math.cos(car.heading);
    if (forward > 0 && forward < 170 && Math.abs(lateral) < 46) {
      avoid = lateral >= 0 ? -72 : 72;
      break;
    }
  }
  const target = racingTarget(track, car, look, (car.driver.offset ?? 0) + avoid);
  const diff = angleTo(car, target.x, target.y);
  car.steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Lift off for a corner that is coming up fast, brake only for a really tight one.
  const bend = Math.abs(curvatureAhead(track, car.s, 320));
  const cornerSpeed = bend > 0.0016 ? 300 : bend > 0.0009 ? 460 : CAR.topSpeed;
  const targetSpeed = cornerSpeed * (0.9 + 0.1 * skill);
  car.throttle = car.speed < targetSpeed ? 1 : 0;
  car.brake = car.speed > targetSpeed + 60;
  if (car.offTrack) {
    // A rival that runs wide gets back on the asphalt instead of mowing the lawn.
    car.throttle = 0.6;
    car.brake = false;
  }
}

/** The autopilot that plays the player's car for screenshots: same idea, braver. */
export function driveAutopilot(car, track) {
  const target = racingTarget(track, car, 210, 0);
  const diff = angleTo(car, target.x, target.y);
  car.steer = Math.max(-1, Math.min(1, diff * 2.4));
  const bend = Math.abs(curvatureAhead(track, car.s, 340));
  const cornerSpeed = bend > 0.0016 ? 330 : bend > 0.0009 ? 480 : CAR.topSpeed;
  car.throttle = car.speed < cornerSpeed ? 1 : 0;
  car.brake = car.speed > cornerSpeed + 70;
}
