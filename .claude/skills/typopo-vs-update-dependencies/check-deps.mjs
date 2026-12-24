// Read-only report for the typopo-vs-update-dependencies skill. Needs network and `ncu` on PATH.
import { execSync } from 'child_process';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

// Packages that are never bumped by the skill. Keep in step with the
// "Fixed exceptions" section in SKILL.md.
const LOCKED = ['@types/vscode'];

const run = (command) => execSync(command, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const npmView = (spec, field) => JSON.parse(run(`npm view ${spec} ${field} --json`) || 'null');
const major = (range) =>
  Number(
    String(range)
      .replace(/^[^\d]*/, '')
      .split('.')[0]
  );

// pnpm-workspace.yaml may or may not set a release age; no entry means no cooldown set here.
const readWorkspace = () => {
  const yaml = readFileSync(path.join(ROOT, 'pnpm-workspace.yaml'), 'utf8');
  const minutes = Number(yaml.match(/^minimumReleaseAge:\s*(\d+)/m)?.[1] ?? 0);
  const block = yaml.split(/^minimumReleaseAgeExclude:\s*$/m)[1] ?? '';
  const excludes = [];
  for (const line of block.split('\n')) {
    const entry = line.match(/^\s+-\s+'?([^'\s]+)'?\s*$/);
    if (entry) excludes.push(entry[1]);
    else if (line.trim() && !line.startsWith(' ')) break;
  }
  return { minutes, excludes };
};

// The Node versions CI runs on, from every workflow's `node-version:`.
const readCiNodes = () => {
  const dir = path.join(ROOT, '.github', 'workflows');
  const versions = new Set();
  for (const file of readdirSync(dir)) {
    const yaml = readFileSync(path.join(dir, file), 'utf8');
    for (const match of yaml.matchAll(/node-version:\s*'?"?([\w.]+)/g)) versions.add(`${match[1]} (${file})`);
  }
  return [...versions];
};

const ncu = (target, cooldown) => {
  const flags = [`--jsonUpgraded`, `--target ${target}`];
  if (cooldown) flags.push(`--cooldown ${cooldown}`);
  if (LOCKED.length) flags.push(`--reject ${LOCKED.join(',')}`);
  return JSON.parse(run(`ncu ${flags.join(' ')}`) || '{}');
};

// The newest stable 1.x.0 released at least a year ago, see *Minimum VS Code version* in SKILL.md.
const findVscodeFloor = () => {
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  return Object.entries(npmView('@types/vscode', 'time'))
    .filter(([version, published]) => /^1\.\d+\.0$/.test(version) && Date.parse(published) <= cutoff)
    .sort(([, a], [, b]) => Date.parse(b) - Date.parse(a))[0];
};

const readManifest = () => JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

// Excludes whose version is now older than the cooldown; pnpm no longer needs them.
const findStaleExcludes = ({ minutes, excludes }) => {
  const cutoff = Date.now() - minutes * 60_000;
  return excludes
    .map((entry) => {
      const at = entry.lastIndexOf('@');
      if (at <= 0) return null;
      const name = entry.slice(0, at);
      const version = entry.slice(at + 1);
      const published = npmView(name, 'time')?.[version];
      return published && Date.parse(published) < cutoff ? { entry, published } : null;
    })
    .filter(Boolean);
};

const manifest = readManifest();
const current = { ...manifest.devDependencies, ...manifest.dependencies };
const workspace = readWorkspace();
const cooldown = workspace.minutes ? `${workspace.minutes}m` : '';
const minor = ncu('minor', cooldown);
const latest = ncu('latest', cooldown);
const majors = Object.fromEntries(
  Object.entries(latest).filter(([name, version]) => major(version) > major(current[name]))
);
const pins = Object.keys(current).filter((name) => /^\d/.test(current[name]));
const stale = workspace.minutes ? findStaleExcludes(workspace) : [];
const enginesOf = (name, to) => npmView(`${name}@${String(to).replace(/^[^\d]*/, '')}`, 'engines')?.node ?? '-';

const line = (name, to) =>
  `  ${name.padEnd(44)} ${String(current[name]).padEnd(10)} → ${String(to).padEnd(10)} node ${enginesOf(name, to)}`;

console.log(`cooldown in pnpm-workspace.yaml: ${cooldown || 'none'}   rejected: ${LOCKED.join(', ') || 'none'}`);
console.log(`CI Node: ${readCiNodes().join(', ')}`);
console.log(
  `engines.vscode: ${manifest.engines?.vscode}   @types/vscode: ${current['@types/vscode']} (installed ${JSON.parse(readFileSync(path.join(ROOT, 'node_modules/@types/vscode/package.json'), 'utf8')).version})`
);
const [floor, floorDate] = findVscodeFloor();
console.log(`VS Code floor (one year old): ${floor}, released ${floorDate.slice(0, 10)}`);
console.log(`\nminor/patch (${Object.keys(minor).length})`);
for (const [name, to] of Object.entries(minor)) console.log(line(name, to));
console.log(`\nmajors (${Object.keys(majors).length})`);
for (const [name, to] of Object.entries(majors)) console.log(line(name, to));
console.log(`\nexact pins to turn into ^ ranges (${pins.length})`);
for (const name of pins) console.log(`  ${name}@${current[name]}`);
console.log(`\nstale minimumReleaseAgeExclude entries (${stale.length} of ${workspace.excludes.length})`);
for (const { entry, published } of stale) console.log(`  ${entry}  published ${published.slice(0, 10)}`);
