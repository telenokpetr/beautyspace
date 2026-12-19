import { readFile, mkdir, writeFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Appearance, defaultAppearance, validAppearance } from './appearance';
const directory = path.resolve(/* turbopackIgnore: true */ process.env.BEAUTYSPACE_DATA_DIR || path.join(process.cwd(), '.data'));
const filename = path.join(directory, 'appearance.json');
export async function getAppearance(): Promise<Appearance> {
  try { const value = JSON.parse(await readFile(filename, 'utf8')); return validAppearance(value) ? value : defaultAppearance; }
  catch (error) { if (error instanceof SyntaxError) { console.error('Invalid appearance JSON, using default theme'); return defaultAppearance; } if ((error as NodeJS.ErrnoException).code === 'ENOENT') return defaultAppearance; throw error; }
}
export async function saveAppearance(value: Appearance) {
  await mkdir(directory, { recursive: true });
  const temporary = path.join(directory, `${randomUUID()}.tmp`);
  await writeFile(temporary, JSON.stringify(value, null, 2), { mode: 0o600 });
  try { await rename(temporary, filename); }
  finally { await unlink(temporary).catch(() => {}); }
}
