import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('the published entry resolves and type-checks as a strict TypeScript consumer', () => {
  const command = fileURLToPath(new URL('../../../node_modules/typescript/bin/tsc', import.meta.url));
  const fixture = fileURLToPath(new URL('./usage.ts', import.meta.url));
  const result = spawnSync(process.execPath, [command, '--strict', '--noEmit', '--module', 'nodenext', fixture], { encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
});
