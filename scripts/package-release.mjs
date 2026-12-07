import './build.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { zipSync } from 'fflate';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const prefix = `vine-ui-v${version}`;
const excluded = new Set(['.git', 'node_modules', 'target', 'build', 'release', 'test-results', 'playwright-report']);
const files = {};
async function collect(directory, relative = '') {
  for (const entry of (await fs.readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    if (excluded.has(entry.name) || entry.name.startsWith('.env') || entry.name.endsWith('.log')) continue;
    const name = relative ? `${relative}/${entry.name}` : entry.name;
    if (name === 'examples/offline/demo.js') continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(absolute, name);
    else if (entry.isFile()) files[`${prefix}/${name}`] = [new Uint8Array(await fs.readFile(absolute)), { mtime: new Date('2026-01-01T00:00:00Z') }];
  }
}
await collect(root);
const directory = path.join(root, 'release');
await fs.mkdir(directory, { recursive: true });
const archive = `${prefix}.zip`;
const bytes = zipSync(files, { level: 9 });
await fs.writeFile(path.join(directory, archive), bytes);
const checksum = createHash('sha256').update(bytes).digest('hex');
await fs.writeFile(path.join(directory, 'SHA256SUMS'), `${checksum}  ${archive}\n`);
console.log(`Created release/${archive}: ${Object.keys(files).length} files, ${bytes.length} bytes`);
