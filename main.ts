// Sunset Grand Prix — the hand-in program (Node 22+, standard library only).
// It copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts, the summary
// the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: 4 screenshots at most, 256 KiB each; game/ at most 993
// files and 48 MiB; the dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

checkScreenshots(join(out, 'screenshots'));
checkGameTree(join(out, 'game'));

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  console.log(`dossier.json written: ${dossier.length} bytes, ${countGameFiles(join(out, 'game'))} game files, shots: ${shots.join(', ')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listProblems(out));
  process.exitCode = 1;
}

// ---- local checks, before buildDossier has its say ----

/** Screenshots must be 3 or 4 real PNG/JPEG files, each within the byte cap. */
function checkScreenshots(dir: string): void {
  if (!existsSync(dir)) throw new Error('screenshots/ is missing');
  const names = readdirSync(dir)
    .filter((name) => !name.startsWith('.') && lstatSync(join(dir, name)).isFile())
    .sort();
  if (names.length < 3 || names.length > (caps.screenshots?.max ?? 4)) {
    throw new Error(`screenshots/ holds ${names.length} images (need 3 or 4)`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const file = join(dir, name);
    const bytes = lstatSync(file).size;
    if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
      throw new Error(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots?.max_bytes})`);
    }
    const head = readFileSync(file).subarray(0, 8);
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) throw new Error(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
}

/** game/ must hold an index.html within its 1 MiB cap, and no symlinks or specials. */
function checkGameTree(dir: string): void {
  if (!existsSync(join(dir, 'index.html'))) throw new Error('game/index.html is missing');
  const indexBytes = lstatSync(join(dir, 'index.html')).size;
  if (indexBytes > 1048576) throw new Error(`game/index.html is ${indexBytes} bytes (max 1048576)`);
  let entries = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      entries += 1;
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) bytes += lstatSync(path).size;
      else throw new Error(`game/ holds a non-file: ${path}`);
    }
  }
  if (entries > (caps.game_max_files ?? 993)) throw new Error(`game/ has ${entries} entries (max ${caps.game_max_files})`);
  if (bytes > (caps.game_max_bytes ?? 50331648)) throw new Error(`game/ is ${bytes} bytes (max ${caps.game_max_bytes})`);
}

/** How many plain files game/ holds, for the summary line. */
function countGameFiles(dir: string): number {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) total += 1;
    }
  }
  return total;
}

/** A short, human-readable list of what is wrong with the output directory. */
function listProblems(dir: string): string {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) found.push('game/index.html is missing');
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) found.push('screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
    if (shots.length === 0) found.push('screenshots/ holds no image');
  }
  if (found.length === 0) found.push('nothing obvious: see buildDossier’s message above');
  return found.map((line) => `  - ${line}`).join('\n');
}
