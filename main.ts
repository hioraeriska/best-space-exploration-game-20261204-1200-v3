// EMBERFALL — hand-in program (Node 22, no dependencies).
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts, exactly as the bounty requires.
//
// The grader runs `node main.ts` with no arguments, from whatever
// working directory the sandbox happens to use — so the input
// directory is taken from this file's own spot on disk, never from
// the process working directory.
// MAKEFUN_INPUT_DIR may override it. Output defaults to /output;
// MAKEFUN_OUTPUT_DIR stands in for it outside the grader. The output
// directory is created, never removed: mkdirSync, then cpSync, then
// buildDossier.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const programDir = dirname(fileURLToPath(import.meta.url));
const inputDir = process.env.MAKEFUN_INPUT_DIR || programDir;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Caps mirror the bounty's gate.json: 4 screenshots at most 256 KiB each,
// 160 KiB of dossier text, game/ at most 993 entries / 48 MiB. Passing
// them makes this program fail exactly where the scorer would.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(inputDir, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(inputDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('wrote dossier.json (' + dossier.length + ' bytes)');
