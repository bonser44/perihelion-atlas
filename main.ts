// Perihelion Atlas — make.fun entry runner (Node 22, standard library only).
// Copies static game files and screenshots into the output directory and writes
// the deterministic dossier.json via the vendored makefun-game library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function packageEntry(sourceRoot: string, outputDir: string): void {
  const gameSrc = join(sourceRoot, 'game');
  const shotsSrc = join(sourceRoot, 'screenshots');
  const gameDst = join(outputDir, 'game');
  const shotsDst = join(outputDir, 'screenshots');

  mkdirSync(outputDir, { recursive: true });
  cpSync(gameSrc, gameDst, { recursive: true });
  mkdirSync(shotsDst, { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDst, { recursive: true });
  }

  const dossierPayload = buildDossier(outputDir, SCORER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossierPayload);
}

try {
  packageEntry(REPO_ROOT, OUTPUT_DIR);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Perihelion Atlas dossier check failed: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
