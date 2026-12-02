// Sunset Grand Prix — boot and game loop. The page reads ?shot= and ?seed=:
// with a shot it stages one deterministic frame for a screenshot; without one
// it runs the live race with keyboard and touch controls.

import { STEP, VIEW } from './config.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import {
  SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE,
  makeWorld, startCountdown, stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const audio = makeAudio();
const input = makeInput();
input.bindTouch('btn-left', 'touchLeft');
input.bindTouch('btn-right', 'touchRight');
input.bindTouch('btn-gas', 'touchGas');
input.bindTouch('btn-brake', 'touchBrake');

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

if (shotName) {
  // Screenshot mode: stage the scene synchronously and draw it once.
  const world = stageShot(shotName, seed);
  draw(ctx, world);
  document.title = `Sunset Grand Prix — ${shotName}`;
} else {
  const world = makeWorld(20261202);
  let accumulator = 0;
  let last = performance.now();
  let lastLapShown = 1;

  function frame(now) {
    const oneShot = input.consume();
    if (oneShot.mutePressed) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off' : 'Sound on');
    }
    audio.unlock();

    if (world.screen === SCREEN_TITLE && oneShot.startPressed) {
      audio.unlock();
      startCountdown(world);
      announce('Race starting. Three laps of the Sunset Loop.');
    } else if (world.screen === SCREEN_FINISH && (oneShot.startPressed || oneShot.restartPressed)) {
      const fresh = makeWorld(20261202 + Math.floor(Math.random() * 1000));
      Object.assign(world, fresh);
      startCountdown(world);
    } else if (world.screen === SCREEN_RACE && oneShot.restartPressed) {
      const fresh = makeWorld(20261202 + Math.floor(Math.random() * 1000));
      Object.assign(world, fresh);
      startCountdown(world);
    }

    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      const events = stepWorld(world, input, STEP);
      void events;
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 8) accumulator = 0;

    // Sound follows the race; beeps and fanfares follow the events.
    const player = world.cars[0];
    audio.update(player.speed, 640, player.skidding, player.offTrack, world.screen === SCREEN_RACE);
    for (const event of world.events) {
      if (event.type === 'countdown') audio.countdownBeep(event.step === 0);
      if (event.type === 'go') audio.countdownBeep(true);
      if (event.type === 'lap' && event.lap <= 3) announce(`Lap ${event.lap} of 3. Last lap ${event.lapTime.toFixed(1)} seconds.`);
      if (event.type === 'finished' && event.car.driver.name === 'YOU') {
        audio.fanfare();
        announce('Race finished.');
      }
    }
    if (player.lap !== lastLapShown) {
      lastLapShown = player.lap;
    }

    draw(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
