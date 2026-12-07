# typopo-vscode

A VS Code extension and a command-line tool that run the [typopo](https://www.npmjs.com/package/typopo) library over a selection or a file, fixing microtypography in English, German (de-de, de-ch), Slovak, Czech and Rusyn. Markdown, MDX and MDC go through a remark AST so that code, tables and syntax stay untouched; every other file type is passed to `fixTypos()` whole. esbuild bundles both entry points into `dist/`: `src/extension.ts` → `dist/extension.js` (the `.vsix`) and `src/cli.ts` → `dist/cli.cjs` (the npm package).

## Rules

Rules live in `.claude/rules/`, one file per task. Read the ones that match what you are about to do, not all of them.

| File | Read it when |
| --- | --- |
| `structure.md` | deciding where a change goes, adding a setting, CLI flag or locale, touching what ships in the `.vsix` or the npm package, or changing a file the agent instructions describe |
| `verification.md` | finishing a change: the checks in order, the other commands, what runs without you |

## Skills

| Skill | Use it when |
| --- | --- |
| `typopo-vs-update-dependencies` | bumping npm packages, typopo included. On the current branch: a green baseline, minor and patch bumps, the full verification, then majors one at a time. Stops before committing |

## Gotchas

These fail silently: nothing errors, the result is just wrong.

- **Every library is a devDependency.** esbuild bundles typopo, unified and the remark plugins into `dist/`, so the extension ships no `node_modules`. A bump of any of them changes what users get with no source change.
- **`@types/vscode` must not run ahead of `engines.vscode`.** The types decide which VS Code APIs compile; `engines.vscode` and the integration test's pinned `version` (`src/test/integration/run-integration-tests.ts`) decide what users run. Code that compiles against newer types breaks on the oldest supported VS Code.
- **`pnpm lint` covers less in CI than locally.** The glob in the `lint` script is unquoted: on Windows eslint expands it to every `.ts` file, under a POSIX shell (CI) `sh` expands it to `src/*/*.ts` only. A lint error in `src/extension.ts`, `src/cli.ts` or a test can pass CI.
- **pnpm writes `minimumReleaseAgeExclude` entries into `pnpm-workspace.yaml` by itself** when an install pulls a package newer than its release-age cooldown. CI pins pnpm 10; there is no `packageManager` field, so a local pnpm may be a different major.
- **`src/cli.ts` must not import `vscode`**, directly or through `selection-helper.ts`. The bundle builds, then fails at start-up outside VS Code.

## Working agreements

- **A change includes its agent instructions.** When a change makes `AGENTS.md`, a rule or a skill untrue, updating it is part of that change. `structure.md` (*Agent instructions*) maps source files to the instructions that describe them.
- **Running text, not hard wraps**, in `AGENTS.md` and the markdown in `.claude/`: one line per paragraph or list item.
- **Never stage, commit or push** unless asked. Leave the working tree for the owner.
- Investigation notes and one-off scripts go in `temp/` (gitignored).
