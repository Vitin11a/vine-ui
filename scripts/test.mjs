import './build.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const directory = path.join(root, 'packages/web/test');
const files = fs.readdirSync(directory).filter(name => name.endsWith('.test.mjs')).sort().map(name => path.join(directory, name));
if (!files.length) throw new Error('No web tests were found.');
const env = { ...process.env };
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
if (!env.VINE_CHROME_EXECUTABLE && process.platform === 'win32' && fs.existsSync(chrome)) env.VINE_CHROME_EXECUTABLE = chrome;
const result = spawnSync(process.execPath, ['--test', ...files], { cwd: root, env, stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
