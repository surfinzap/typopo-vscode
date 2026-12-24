// Run release-note examples through the last released command-line tool and the current build.
//
// Usage: node .claude/skills/typopo-vs-release-notes/compare-examples.mjs <cases.json> [version]
//   cases.json: [["en-us", "input"], ["cs", "input", ["--frontmatter-keys", "title"]], …]
//   version: the npm release to compare against, the latest git tag by default (2.3.0 or later)
//
// dist/ is not committed, so the released build comes from npm (needs network once per version).
// The current build is dist/cli.cjs: run `pnpm build` first.
// Prints one block per case and flags those whose output did not change.

import { execFile, execSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const run = (command, cwd = ROOT) => execSync(command, { cwd, encoding: 'utf8' }).trim();
const execFileAsync = promisify(execFile);

const [casesFile, versionArg] = process.argv.slice(2);
if (!casesFile) {
  console.error('Usage: compare-examples.mjs <cases.json> [version]');
  process.exit(1);
}

const version = versionArg ?? run('git describe --tags --abbrev=0');
if (!/^\d+\.\d+\.\d+[\w.-]*$/.test(version)) throw new Error(`Not a version: ${version}`);

const currentCli = path.join(ROOT, 'dist', 'cli.cjs');
if (!existsSync(currentCli)) throw new Error('dist/cli.cjs is missing: run `pnpm build` first');

const tempDir = path.join(ROOT, 'temp', 'release-notes');
const releaseDir = path.join(tempDir, version);
const releasedCli = path.join(releaseDir, 'package', 'dist', 'cli.cjs');
if (!existsSync(releasedCli)) {
  mkdirSync(releaseDir, { recursive: true });
  run(`npm pack typopo-vscode@${version} --silent`, releaseDir);
  run(`tar -xzf typopo-vscode-${version}.tgz`, releaseDir);
}

const cases = JSON.parse(readFileSync(path.resolve(casesFile), 'utf8'));
const runDir = path.join(tempDir, `run-${process.pid}`);

// The tool fixes every file in a directory, so cases with the same options share one process.
const groups = new Map();
cases.forEach(([locale, input, flags = []], index) => {
  const options = ['--locale', locale, ...flags];
  const key = JSON.stringify(options);
  if (!groups.has(key)) groups.set(key, { options, items: [] });
  groups.get(key).items.push({ index, input });
});

const fixAll = async (cli, side) => {
  const outputs = [];
  let groupIndex = 0;
  for (const { options, items } of groups.values()) {
    const dir = path.join(runDir, side, String(groupIndex++));
    mkdirSync(dir, { recursive: true });
    const fileOf = (index) => path.join(dir, `${index}.md`);
    for (const { index, input } of items) writeFileSync(fileOf(index), input);
    await execFileAsync(process.execPath, [cli, ...options, dir]);
    for (const { index } of items) outputs[index] = readFileSync(fileOf(index), 'utf8');
  }
  return outputs;
};

try {
  const [released, current] = await Promise.all([
    fixAll(releasedCli, 'released'),
    fixAll(currentCli, 'current'),
  ]);

  const show = (text) => JSON.stringify(text).replaceAll('\u00a0', '⍽');
  let unchanged = 0;
  cases.forEach(([locale, input, flags = []], index) => {
    const same = released[index] === current[index];
    if (same) unchanged++;
    console.log(`${same ? 'UNCHANGED' : 'fixed'} ${[locale, ...flags].join(' ')} ${show(input)}`);
    console.log(`  ${version}: ${show(released[index])}`);
    console.log(`  now:   ${show(current[index])}`);
  });
  console.log(
    `\n${cases.length} cases against ${version}, ${unchanged} unchanged (⍽ is a non-breaking space)`
  );
} finally {
  rmSync(runDir, { recursive: true, force: true });
}
