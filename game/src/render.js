// Everything the player sees: the sunset grass, the asphalt ribbon with its kerbs,
// the cars with their headlights and numbers, the particles, and the HUD — lap,
// position, speed, times, minimap — plus the title, countdown and finish screens.
// The camera follows the player and pulls back as speed builds.

import { FONT, FONT_DISPLAY, KERB_WIDTH, PALETTE, RACE_LAPS, TRACK_HALF_WIDTH, VIEW } from './config.js';
import { pointAt } from './track.js';
import { formatTime, kmh, playerCar, SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE } from './world.js';

/** Draw the whole frame for `world` on `ctx` (a 1280x720 canvas). */
export function draw(ctx, world) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawWorld(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, world);
  else if (world.screen === SCREEN_FINISH) drawFinish(ctx, world);
  else drawHud(ctx, world);
  if (world.finishFlash > 0) {
    ctx.fillStyle = `rgba(255, 240, 200, ${world.finishFlash * 0.35})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawWorld(ctx, world) {
  const { camera, track } = world;
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Grass: a sunset field with mown stripes and scattered trees and bushes.
  drawGrass(ctx, world);
  drawTrack(ctx, world);
  drawSkidMarks(ctx, world);
  drawBoostPads(ctx, world);
  drawStartLine(ctx, world);
  for (const car of world.cars) drawCar(ctx, car, world);
  drawParticles(ctx, world);

  ctx.restore();

  // Speed lines at the screen edge when the player is flat out.
  const player = playerCar(world);
  if (world.screen === SCREEN_RACE && Math.abs(player.speed) > 520) {
    const alpha = Math.min(0.5, (Math.abs(player.speed) - 520) / 240);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const y = ((i * 173 + 60) % VIEW.height);
      const x = VIEW.width - 30 - (i % 3) * 12;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 70 + (i % 4) * 18, y);
      ctx.stroke();
    }
  }
}

function drawGrass(ctx, world) {
  const { camera } = world;
  const view = 900 / camera.zoom;
  const x0 = Math.floor((camera.x - view) / 260) * 260;
  const y0 = Math.floor((camera.y - view) / 260) * 260;
  for (let x = x0; x < camera.x + view; x += 260) {
    for (let y = y0; y < camera.y + view; y += 260) {
      const checker = ((x / 260 + y / 260) % 2 + 2) % 2;
      ctx.fillStyle = checker === 0 ? PALETTE.grass : PALETTE.grassDark;
      ctx.fillRect(x, y, 260, 260);
    }
  }
  // Trees and bushes, placed by a hash of their grid cell so they never move.
  for (let x = x0; x < camera.x + view; x += 260) {
    for (let y = y0; y < camera.y + view; y += 260) {
      const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      if (h < 0.24) {
        const tx = x + 40 + h * 180;
        const ty = y + 50 + ((h * 7) % 1) * 160;
        if (world.track && distanceToTrack(world, tx, ty) < TRACK_HALF_WIDTH + 90) continue;
        ctx.fillStyle = '#1d5c22';
        ctx.beginPath();
        ctx.arc(tx, ty, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2f8f36';
        ctx.beginPath();
        ctx.arc(tx - 6, ty - 6, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(tx - 4, ty + 12, 8, 14);
      }
    }
  }
}

function distanceToTrack(world, x, y) {
  let best = Infinity;
  for (let i = 0; i < world.track.count; i += 24) {
    const p = world.track.points[i];
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (d < best) best = d;
  }
  return best;
}

function ribbonPath(ctx, track, halfWidth) {
  ctx.beginPath();
  for (let i = 0; i <= track.count; i += 1) {
    const p = track.points[i % track.count];
    const h = track.heading[i % track.count];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const x = p[0] + nx * halfWidth;
    const y = p[1] + ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = track.count; i >= 0; i -= 1) {
    const p = track.points[i % track.count];
    const h = track.heading[i % track.count];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    ctx.lineTo(p[0] - nx * halfWidth, p[1] - ny * halfWidth);
  }
  ctx.closePath();
}

function drawTrack(ctx, world) {
  const { track } = world;
  // Kerb: a wider ribbon underneath, striped red and white along its length.
  ribbonPath(ctx, track, TRACK_HALF_WIDTH + KERB_WIDTH);
  ctx.fillStyle = PALETTE.kerbWhite;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < track.count; i += 1) {
    if (Math.floor(track.dist[i] / 90) % 2 === 0) continue;
    const p = track.points[i];
    const h = track.heading[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    ctx.fillStyle = PALETTE.kerbRed;
    const edge = TRACK_HALF_WIDTH + KERB_WIDTH;
    ctx.fillRect(p[0] - nx * edge - 45, p[1] - ny * edge - 45, 90, 90);
    ctx.fillRect(p[0] + nx * edge - 45, p[1] + ny * edge - 45, 90, 90);
  }
  ctx.restore();
  // Asphalt.
  ribbonPath(ctx, track, TRACK_HALF_WIDTH);
  ctx.fillStyle = PALETTE.asphalt;
  ctx.fill();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(245, 240, 230, 0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  for (let i = 0; i <= track.count; i += 1) {
    const p = track.points[i % track.count];
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSkidMarks(ctx, world) {
  for (const mark of world.skidMarks) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.heading);
    ctx.fillStyle = `rgba(20, 20, 24, ${Math.min(0.5, mark.life / 8)})`;
    ctx.fillRect(-14, -11, 28, 5);
    ctx.fillRect(-14, 6, 28, 5);
    ctx.restore();
  }
}

function drawBoostPads(ctx, world) {
  for (const pad of world.boosts) {
    const p = pointAt(world.track, pad.s, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.heading);
    ctx.fillStyle = 'rgba(56, 225, 255, 0.25)';
    ctx.fillRect(-30, -TRACK_HALF_WIDTH + 14, 60, TRACK_HALF_WIDTH * 2 - 28);
    ctx.fillStyle = PALETTE.boost;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('» BOOST »', 0, 0);
    ctx.restore();
  }
}

function drawStartLine(ctx, world) {
  const p = pointAt(world.track, 0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.heading);
  const half = TRACK_HALF_WIDTH - 4;
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 12; i += 1) {
      const y = -half + (i * (half * 2)) / 12;
      const dark = (i + row) % 2 === 0;
      ctx.fillStyle = dark ? '#111111' : '#f5f0e6';
      ctx.fillRect(row * 14 - 14, y, 14, (half * 2) / 12);
    }
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET LOOP', 0, -half - 26);
  ctx.restore();
}

function drawCar(ctx, car, world) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a rounded wedge with a nose, cabin and spoiler.
  ctx.fillStyle = car.driver.dark;
  roundRect(ctx, -24, -13, 48, 26, 7);
  ctx.fill();
  ctx.fillStyle = car.driver.colour;
  roundRect(ctx, -22, -11, 44, 22, 6);
  ctx.fill();
  // Nose stripe.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(14, -11, 4, 22);
  // Cabin and windshield.
  ctx.fillStyle = '#101418';
  roundRect(ctx, -6, -8, 14, 16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 220, 255, 0.75)';
  roundRect(ctx, 4, -7, 6, 14, 3);
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(-26, -13, 5, 26);
  // Headlights.
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(21, -9, 3, 5);
  ctx.fillRect(21, 4, 3, 5);
  // Wheels.
  ctx.fillStyle = '#141414';
  ctx.fillRect(-16, -14, 12, 5);
  ctx.fillRect(-16, 9, 12, 5);
  ctx.fillRect(8, -14, 12, 5);
  ctx.fillRect(8, 9, 12, 5);
  // Boost flame.
  if (car.boost > 0) {
    ctx.fillStyle = 'rgba(56, 225, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-26, -7);
    ctx.lineTo(-40 - Math.random() * 12, 0);
    ctx.lineTo(-26, 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Name tag above the car.
  ctx.save();
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillText(car.driver.name, car.x + 1, car.y - 20 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(car.driver.name, car.x, car.y - 20);
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = p.kind === 'smoke' ? alpha * 0.5 : alpha;
    ctx.translate(p.x, p.y);
    if (p.kind === 'confetti') {
      ctx.rotate(p.angle);
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1 + (1 - alpha) * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, world) {
  const player = playerCar(world);
  // Top-left: lap and position.
  panel(ctx, 18, 16, 250, 86);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('LAP', 34, 40);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT_DISPLAY}`;
  ctx.fillText(`${Math.min(player.lap, RACE_LAPS)} / ${RACE_LAPS}`, 34, 72);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('POSITION', 150, 40);
  ctx.fillStyle = player.position === 1 ? PALETTE.gold : PALETTE.text;
  ctx.font = `bold 30px ${FONT_DISPLAY}`;
  ctx.fillText(`${player.position}${ordinal(player.position)} / 4`, 150, 72);

  // Top-centre: race time and best lap.
  panel(ctx, VIEW.width / 2 - 150, 16, 300, 62);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('TIME', VIEW.width / 2 - 70, 40);
  ctx.fillText('BEST LAP', VIEW.width / 2 + 70, 40);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 24px ${FONT_DISPLAY}`;
  ctx.fillText(formatTime(world.raceTime), VIEW.width / 2 - 70, 66);
  ctx.fillText(formatTime(player.bestLap || world.best.lap), VIEW.width / 2 + 70, 66);

  // Bottom-right: the speedometer.
  panel(ctx, VIEW.width - 238, VIEW.height - 118, 220, 100);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 56px ${FONT_DISPLAY}`;
  ctx.fillText(String(kmh(player.speed)), VIEW.width - 70, VIEW.height - 44);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('km/h', VIEW.width - 32, VIEW.height - 44);
  // Speed bar.
  const ratio = Math.min(1, Math.abs(player.speed) / 640);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  roundRect(ctx, VIEW.width - 220, VIEW.height - 34, 184, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.boost > 0 ? PALETTE.boost : PALETTE.gold;
  roundRect(ctx, VIEW.width - 220, VIEW.height - 34, 184 * ratio, 10, 5);
  ctx.fill();

  if (player.boost > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.boost;
    ctx.font = `bold 22px ${FONT_DISPLAY}`;
    ctx.fillText('BOOST!', VIEW.width - 128, VIEW.height - 132);
  }

  // Minimap, bottom-left.
  drawMinimap(ctx, world);

  // Off-track warning and messages.
  if (player.offTrack) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 22px ${FONT_DISPLAY}`;
    ctx.fillText('OFF TRACK — BACK TO THE ASPHALT!', VIEW.width / 2, 118);
  }
  if (world.message) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 34px ${FONT_DISPLAY}`;
    ctx.fillText(world.message, VIEW.width / 2, 170);
  }

  // Controls hint, first seconds only.
  if (world.raceTime < 6) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 247, 236, 0.85)';
    ctx.font = `16px ${FONT}`;
    ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → steer · R restart · M mute', VIEW.width / 2, VIEW.height - 16);
  }
}

function ordinal(n) {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}

function drawMinimap(ctx, world) {
  const { track } = world;
  const w = 190;
  const h = 118;
  const x = 18;
  const y = VIEW.height - h - 16;
  panel(ctx, x, y, w, h);
  const minX = Math.min(...track.points.map((p) => p[0]));
  const maxX = Math.max(...track.points.map((p) => p[0]));
  const minY = Math.min(...track.points.map((p) => p[1]));
  const maxY = Math.max(...track.points.map((p) => p[1]));
  const scale = Math.min((w - 24) / (maxX - minX), (h - 24) / (maxY - minY));
  const ox = x + 12 + ((w - 24) - (maxX - minX) * scale) / 2;
  const oy = y + 12 + ((h - 24) - (maxY - minY) * scale) / 2;
  const toMap = (px, py) => [ox + (px - minX) * scale, oy + (py - minY) * scale];
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= track.count; i += 4) {
    const p = track.points[i % track.count];
    const [mx, my] = toMap(p[0], p[1]);
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.stroke();
  for (const car of world.cars) {
    const [mx, my] = toMap(car.x, car.y);
    ctx.fillStyle = car.driver.colour;
    ctx.beginPath();
    ctx.arc(mx, my, car.driver.name === 'YOU' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.driver.name === 'YOU') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(16, 8, 32, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('WELCOME TO THE', VIEW.width / 2, 168);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 84px ${FONT_DISPLAY}`;
  ctx.fillText('SUNSET', VIEW.width / 2, 252);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 336);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Three laps of the Sunset Loop. Four cars. One winner. Boost pads on the straights.', VIEW.width / 2, 386);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press ENTER or tap to race', VIEW.width / 2, 448);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('↑ / W accelerate · ↓ / S brake and reverse · ← → / A D steer · touch buttons on mobile', VIEW.width / 2, 486);
  if (world.best.lap || world.best.race) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(`Best lap ${formatTime(world.best.lap)}   ·   Best race ${formatTime(world.best.race)}`, VIEW.width / 2, 528);
  }
  ctx.fillStyle = 'rgba(255, 247, 236, 0.6)';
  ctx.font = `15px ${FONT}`;
  ctx.fillText('NOVA · VESPER · ORION are waiting on the grid.', VIEW.width / 2, 566);
}

function drawCountdown(ctx, world) {
  const step = Math.ceil(world.countdown);
  const label = step > 0 ? String(step) : 'GO!';
  const pulse = 1 + (world.countdown % 1) * 0.25;
  ctx.textAlign = 'center';
  ctx.fillStyle = step > 0 ? PALETTE.text : '#a3e635';
  ctx.font = `bold ${Math.round(120 * pulse)}px ${FONT_DISPLAY}`;
  ctx.fillText(label, VIEW.width / 2, VIEW.height / 2 + 40);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Hold ↑ to launch', VIEW.width / 2, VIEW.height / 2 + 100);
  drawHud(ctx, world);
}

function drawFinish(ctx, world) {
  ctx.fillStyle = 'rgba(16, 8, 32, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const playerPlace = world.results ? world.results.find((r) => r.isPlayer)?.place : 4;
  const won = playerPlace === 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? PALETTE.gold : PALETTE.text;
  ctx.font = `bold 64px ${FONT_DISPLAY}`;
  ctx.fillText(won ? 'YOU WIN!' : `P${playerPlace} — RACE OVER`, VIEW.width / 2, 150);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(won ? 'Champion of the Sunset Loop.' : 'The Loop is still there. Go again.', VIEW.width / 2, 190);

  // Results table.
  const rows = world.results || [];
  const tableX = VIEW.width / 2 - 260;
  const tableY = 230;
  panel(ctx, tableX, tableY, 520, 54 + rows.length * 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('PLACE', tableX + 24, tableY + 34);
  ctx.fillText('DRIVER', tableX + 120, tableY + 34);
  ctx.fillText('BEST LAP', tableX + 300, tableY + 34);
  ctx.fillText('TIME', tableX + 420, tableY + 34);
  rows.forEach((row, i) => {
    const y = tableY + 34 + (i + 1) * 46;
    ctx.fillStyle = row.isPlayer ? PALETTE.gold : PALETTE.text;
    ctx.font = `bold 22px ${FONT_DISPLAY}`;
    ctx.fillText(`P${row.place}`, tableX + 24, y);
    ctx.fillStyle = row.colour;
    ctx.beginPath();
    ctx.arc(tableX + 102, y - 7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = row.isPlayer ? PALETTE.gold : PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(row.name, tableX + 120, y);
    ctx.font = `18px ${FONT}`;
    ctx.fillText(formatTime(row.bestLap), tableX + 300, y);
    ctx.fillText(row.time ? formatTime(row.time) : `LAP ${row.lap}`, tableX + 420, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Press R or ENTER to race again', VIEW.width / 2, tableY + 54 + rows.length * 46 + 44);
  if (world.best.lap) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Your best lap ever: ${formatTime(world.best.lap)} · Best race: ${formatTime(world.best.race)}`, VIEW.width / 2, tableY + 54 + rows.length * 46 + 76);
  }
}
