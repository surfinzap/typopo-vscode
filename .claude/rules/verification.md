# Verifying a change

## The checks, in this order

```
pnpm test                                               # pretest runs tsc (build:dev) and lint first
pnpm format                                             # prettier --check over src, configs, *.json
pnpm build                                              # esbuild: dist/extension.js and dist/cli.cjs
node dist/cli.cjs --check src/test/fixtures/md-fixed.md # must exit 0 ("nothing to fix")
pnpm test:integration                                   # Mocha inside VS Code; opens a window
```

- **`pnpm format` fails on `package.json` on HEAD** (line endings: `.editorconfig` asks for CRLF, the file is LF; it passes with `--end-of-line lf`). Until the owner settles it, report that failure rather than reformat the file.
- **`pnpm test:integration`** downloads the VS Code version pinned in `src/test/integration/run-integration-tests.ts` into `.vscode-test/` on first run. It is the only check that runs the extension itself; run it when a change touches `src/extension.ts`, `selection-helper.ts`, the processor selection, a setting, or a dependency.
- **Agent instructions.** Check the files that `structure.md` (*Agent instructions*) maps to what you changed, and update any that no longer hold.

## Other commands

| Command | For |
| --- | --- |
| `pnpm test:unit:watch`, `pnpm test:unit:ui` | Vitest in watch mode or its UI; no pretest, fast while iterating |
| `pnpm watch` | rebuilds both bundles on change |
| `pnpm lint:fix`, `pnpm format:fix` | fix lint findings; Prettier `--write` over the `format` files |
| `npx vitest run -u` | update snapshots in `src/test/unit/processors/__snapshots__/`; review the snapshot diff before keeping it |

## What runs without you

- The pre-commit hook (`.husky/pre-commit`) runs lint-staged: `eslint --fix` and `prettier --write` on staged `src/**/*.ts`, prettier on staged configs and `*.json`.
- CI (`.github/workflows/test.yml`, on pull requests and pushes to `main`, Node 20, pnpm 10) runs `pnpm test`, then `npm pack` and checks that `dist/cli.cjs` is in it. Its lint covers fewer files than a local run (see `AGENTS.md`). `pnpm format` and the integration tests run nowhere unless you run them.
- Publishing (`.github/workflows/publish.yml`, on a GitHub release, Node 24) publishes the `.vsix` to the Marketplace and Open VSX and the CLI to npm.
