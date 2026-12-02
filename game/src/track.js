// The Sunset Loop: a closed Catmull-Rom spline through the control points, sampled
// into a dense centreline. Everything about position on track — how far along a car
// is, how far off the racing line, where the next corner bends — comes from this file.

import { CONTROL, TRACK_HALF_WIDTH } from './config.js';

/** Samples per spline segment: 600 points around the loop is smooth at any zoom. */
const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline once: points, headings, cumulative distance, total length. */
export function buildTrack() {
  const n = CONTROL.length;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      points.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  const count = points.length;
  const dist = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    dist[i + 1] = dist[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = dist[count];
  // Heading of each sample, from the next sample, so the start line faces down the straight.
  const heading = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  return { points, count, dist, length, heading };
}

/** The nearest centreline sample to (x, y): index, distance along the track, lateral offset. */
export function nearestOnTrack(track, x, y) {
  let best = 0;
  let bestD2 = Infinity;
  // Coarse pass over every 8th sample, then refine around the winner: cheap and exact enough.
  for (let i = 0; i < track.count; i += 8) {
    const p = track.points[i];
    const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  for (let k = -8; k <= 8; k += 1) {
    const i = (best + k + track.count) % track.count;
    const p = track.points[i];
    const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const p = track.points[best];
  const h = track.heading[best];
  // Signed lateral offset: positive is left of the direction of travel.
  const lateral = -(x - p[0]) * Math.sin(h) + (y - p[1]) * Math.cos(h);
  return { index: best, s: track.dist[best], lateral, dist: Math.sqrt(bestD2) };
}

/** Is (x, y) on the asphalt? A car counts as off-track past the kerb. */
export function onTrack(track, x, y) {
  return nearestOnTrack(track, x, y).dist <= TRACK_HALF_WIDTH - 6;
}

/** The centreline point `ahead` pixels beyond distance `s`, and its heading. */
export function pointAt(track, s, ahead = 0) {
  const wrapped = ((s + ahead) % track.length + track.length) % track.length;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.dist[mid] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1) % track.count;
  const p = track.points[i];
  return { x: p[0], y: p[1], heading: track.heading[i], index: i };
}

/** How sharply the track bends `ahead` pixels beyond `s`, in radians per pixel. */
export function curvatureAhead(track, s, ahead) {
  const a = pointAt(track, s, ahead * 0.5);
  const b = pointAt(track, s, ahead);
  let d = b.heading - a.heading;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d / Math.max(1, ahead * 0.5);
}
