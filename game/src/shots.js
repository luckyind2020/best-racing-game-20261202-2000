// The screenshot scenes behind ?shot=start|play|action|end&seed=1. Each one plays
// the real race forward from a fresh grid for a fixed number of steps, steered by
// the same autopilot a hurried player would use, so the frame is what a real race
// looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { driveAutopilot } from './ai.js';
import { makeWorld, SCREEN_FINISH, SCREEN_RACE, startCountdown, stepWorld } from './world.js';

/** Seconds of autopilot driving before each scene's frame is taken. */
const SCENES = {
  start: 0,
  play: 16,
  action: 34,
  end: 400,
};

/**
 * Build a world staged for the named scene and return the world ready to draw.
 * `end` drives until the player's car finishes the race (or the cap is hit).
 */
export function stageShot(name, seed) {
  const world = makeWorld(seed);
  if (name !== 'play' && name !== 'action' && name !== 'end') return world;

  startCountdown(world);
  // Run the countdown out (3.6 seconds), then the race.
  const countdownSteps = Math.ceil(3.6 / STEP);
  for (let i = 0; i < countdownSteps; i += 1) stepWorld(world, { steer: 0, throttle: 0, brake: false });

  const seconds = SCENES[name] ?? 16;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === SCREEN_FINISH) break;
    const controls = { steer: 0, throttle: 0, brake: false };
    driveAutopilot(world.cars[0], world.track);
    controls.steer = world.cars[0].steer;
    controls.throttle = world.cars[0].throttle;
    controls.brake = world.cars[0].brake;
    stepWorld(world, controls);
  }
  // The end scene wants the finish screen even if the autopilot is slow: keep
  // driving until the player finishes or the step budget runs out.
  if (name === 'end') {
    let guard = 0;
    while (world.screen !== SCREEN_FINISH && guard < 60 / STEP) {
      const controls = { steer: 0, throttle: 0, brake: false };
      driveAutopilot(world.cars[0], world.track);
      controls.steer = world.cars[0].steer;
      controls.throttle = world.cars[0].throttle;
      controls.brake = world.cars[0].brake;
      stepWorld(world, controls);
      guard += 1;
    }
  }
  return world;
}
