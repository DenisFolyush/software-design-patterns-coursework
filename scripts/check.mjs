import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

function files(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(resolve(path, entry.name)) : [resolve(path, entry.name)]);
}

let failed = false;
for (const file of ['src', 'test', 'web', 'scripts'].flatMap(files).filter((file) => /\.(js|mjs)$/.test(file))) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) { failed = true; console.error(result.stderr || result.error?.message); }
}
for (const file of [resolve('README.md'), ...files('docs').filter((file) => file.endsWith('.md'))]) {
  for (const match of readFileSync(file, 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
    const target = match[1].split('#')[0];
    if (!target || /^[a-z]+:/i.test(target)) continue;
    if (!existsSync(resolve(dirname(file), target))) { failed = true; console.error(`Broken local link: ${file}: ${target}`); }
  }
}
if (failed) process.exitCode = 1;
else console.log('JavaScript syntax and local documentation links verified.');
