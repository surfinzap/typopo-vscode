---
name: typopo-vs-update-dependencies
description: >
  Use this skill to update the npm dependencies of typopo-vscode on the current branch, typopo included: a green baseline, minor and patch bumps, the full verification (unit, build, CLI, integration), then majors researched from their changelogs with a proposed migration, and the CHANGELOG lines. Triggers include: "update the dependencies", "bump the packages", "bump typopo", "update typopo to the latest", "run ncu", "are there outdated packages", "/typopo-vs-update-dependencies". Never switches branches, stages, commits or pushes.
---

# Update dependencies

Bump packages on the branch you are on and prove nothing broke. Every package here is a devDependency, but esbuild bundles typopo, unified and the remark plugins into `dist/`, so a bump of those changes what users get with no source change. The tests, the CLI and the integration suite are the proof.

**Never switch branches, stage, commit or push.** The result stays in the working tree for the owner. Uncommitted work already there is fine, but name it in the report so the bump's changes can be told apart.

## Fixed exceptions

`check-deps.mjs` has a `LOCKED` list, the packages `ncu` must not bump; when the owner fixes a package, add it there and here with the reason and the condition for lifting it.

| Package | Why | How it moves |
| --- | --- | --- |
| `@types/vscode` | The types decide which VS Code APIs compile, so they must match the oldest VS Code the extension supports | by the rule in *Minimum VS Code version*, never by `ncu` |

## Minimum VS Code version

The extension supports VS Code releases up to one year old. The floor is the newest stable `1.x.0` that was released at least 12 months before the day of the update; the helper prints it. Go by the release date, not by the month in the release's name: "December 2025" (1.108) shipped in January 2026.

When the floor is above `engines.vscode`, move all three together, in step 2:

- `engines.vscode` in `package.json`: `^1.x.0`
- `@types/vscode` in `package.json`: `~1.x.0`. A `^` range would install newer types than the floor.
- `version` in `src/test/integration/run-integration-tests.ts`: `1.x.0`

Never lower the floor. A raised floor gets its own CHANGELOG line (step 5).

Exact pins (`8.5.31` rather than `^8.5.31`) are not an exception: write every bumped version as a `^` range.

## 1. Baseline and report

```sh
pnpm install --frozen-lockfile
pnpm test
node .claude/skills/typopo-vs-update-dependencies/check-deps.mjs
```

The baseline must pass **before** any bump; a red one is not the update's fault, so stop and report it. Note the test count.

The helper is read-only and needs network and `ncu`. Show the owner its output once, unedited. It lists the CI Node versions, `engines.vscode` against `@types/vscode`, minor/patch bumps and majors (each with the target's `engines.node`), exact pins, and stale `minimumReleaseAgeExclude` entries.

## 2. Apply minor + patch

```sh
ncu -u --target minor --reject @types/vscode   # add --cooldown <n>m and further rejects where they apply
pnpm install
```

Raise the VS Code floor first if *Minimum VS Code version* calls for it. If `ncu` is missing, use `pnpm dlx npm-check-updates`. Turn every exact pin from the report into a `^` range by hand. If `pnpm install` rejects a transitive version as too new, do not add an exclude; report it and leave it.

pnpm may apply a release-age cooldown that `pnpm-workspace.yaml` does not set, and the helper does not see it. When a bumped package is too new, `pnpm install` succeeds but writes the package into `minimumReleaseAgeExclude` by itself. After every install, `git diff pnpm-workspace.yaml` must show no new exclude: otherwise revert that package to its previous range and list it as deferred until it is older.

### typopo

A typopo bump is a user-facing change, not maintenance: it changes what the extension outputs.

- Read its release notes (`https://github.com/surfinzap/typopo/releases/tag/<version>`) for every version between the two.
- **A new locale** means the extension must offer it: follow *Registering new code → A new locale* in `.claude/rules/structure.md`. Propose those edits; the locale's description wording is the owner's call.
- **A changed `fixTypos()` signature or `TypopoLocale` type** shows up in `pnpm test` (tsc). Fix the call sites in `src/processors/` and `src/cli.ts`.
- **Changed output** shows up as failing assertions. A changed expectation that matches the release notes is updated; anything else is a finding for the owner.

## 3. Verify

The checks of `.claude/rules/verification.md`, in its order, including `pnpm test:integration`: it is the only check that runs the bundle inside VS Code, and mocha and `@vscode/test-electron` are among the packages bumped. Any failure stops the run until it is understood. A bump must not change the test count. A new lint rule from a minor bump is a finding to fix or report, never to disable.

- **Prettier / ESLint and their plugins** can reformat files. After a formatting run, `git diff src/test/` must hold no change to a fixture or expected string: test files hold non-breaking spaces and typographic characters that look like ASCII, and a reformat can change them. Revert any such change.
- **The npm package.** Run CI's check: `npm pack`, then `tar -tzf typopo-vscode-*.tgz | grep -qx package/dist/cli.cjs`, then delete the `.tgz`.
- **Node floor.** CI tests on the Node version in `.github/workflows/test.yml` and publishes on the one in `publish.yml`; the helper prints both. A bump whose `engines.node` excludes either passes locally and breaks CI: treat it as a decision for the owner, unless CI's version is already excluded by a package on the baseline, in which case say so in the report.

When a failure traces to one package, revert it to its previous range, reinstall, re-run the failed check, and list it as deferred with the error.

## 4. Majors

Only after step 3 passes. Spawn **one `general-purpose` subagent per major, in parallel**, so release notes stay out of this context, with this brief:

> Package `<name>`, currently `<from>`, target `<to>`, in the typopo-vscode repository (a VS Code extension and CLI in TypeScript, bundled with esbuild, unit-tested with Vitest, integration-tested with Mocha and @vscode/test-electron, linted with ESLint, formatted with Prettier, Markdown parsed with unified/remark). Read its changelog or GitHub release notes for every version between the two. Grep this repository for how the package is used (`src/`, `esbuild.config.mjs`, `vitest.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `.prettierrc`, `package.json` scripts and lint-staged, `.husky/`, `.github/workflows/`). Return at most 15 lines: the breaking changes that touch this repository's usage, the exact migration steps, the minimum Node version, anything that needs a human decision, and a risk rating (low / medium / high). Do not edit files.

Then, one major at a time:

1. Low risk, no decision: bump, migrate, `pnpm install`, re-run step 3.
2. A decision is needed (two reasonable replacements, a dropped feature this repo uses, a Node floor above what CI runs): ask with AskUserQuestion, naming the package and versions.
3. Cannot be migrated cleanly: revert it and list it as deferred.

`@types/node` majors follow Node itself: propose one only to match the Node version the owner runs CI on, and otherwise list it as deferred with that reason.

A major that changes what a tool covers or how it runs (esbuild, TypeScript, Vitest, Mocha, `@vscode/test-electron`, ESLint, Prettier, husky, lint-staged) changes the way of working: update `.claude/rules/verification.md` and the map in `.claude/rules/structure.md` in the same change.

## 5. CHANGELOG

Where the lines go, and what to do when the top version is already released: `.claude/rules/implementation.md` (*CHANGELOG*). The wording:

- `- Bump Typopo package to its latest version ([X.Y.Z](https://github.com/surfinzap/typopo/releases/tag/X.Y.Z))`, if typopo moved.
- `- Bump devDependencies to their latest versions`, if anything else moved.
- `- Require VS Code 1.x or newer`, if the floor moved.

## 6. Report

- VS Code floor: from → to, or unchanged
- bumped: minor/patch count, typopo's from → to, each major with its migration in one line
- deferred: each package with the reason
- test count before and after; integration suite result
- Node-floor findings against CI
- uncommitted work that was already in the tree
- agent instruction files updated, if any
- suggested commit message: `Update dependencies`
