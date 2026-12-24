# Repository structure

Where code goes, what has to be registered for it to work, what ships where, and which files describe other files and must change with them.

## Where a change goes

| The change is | Where |
| --- | --- |
| Which processor handles a document | `src/extension.ts` builds the processor list; the first whose `shouldProcess()` matches wins. `RawTextProcessor` always matches and stays last |
| Markdown, MDX, MDC handling | `src/processors/mdc-processor.ts` (`processMdcText()`) is the entry for all three, in the editor and the CLI. It calls `collectMarkdownReplacements()` in `markdown-processor.ts` for prose and `collectFrontmatterReplacements()` in `frontmatter-processor.ts` for frontmatter |
| Plain text, any other language | `RawTextProcessor` in `src/processors/text-processor.ts`: one replacement for the whole text |
| Selections, the current-line fallback | `src/selection-helper.ts` |
| The command line | `src/cli.ts`; it must not import `vscode` (see `AGENTS.md`) |
| Type declarations for untyped packages | `src/types/` |

A processor returns `TextReplacement`s (offset, length, new text), never a rewritten document. `applyReplacements()` applies them in reverse offset order.

## Registering new code

- **A new processor** needs adding to the array in `activate()` (`src/extension.ts`), before `RawTextProcessor`.
- **A new setting** needs:
  - an entry under `contributes.configuration` in `package.json`
  - reading it in `activate()` (`src/extension.ts`) into `TypopoConfig`
  - a flag in `parseCliArgs()` (`src/cli.ts`) and its usage line, if the CLI should have it
  - the *Settings* section of `README.md`, and *Command line* for a flag
- **A new locale** (a typopo release that adds one) needs:
  - the `typopo.language` `enum` and `enumDescriptions` in `package.json`
  - `description` and `keywords` in `package.json`
  - the locale lists in `README.md`: the tagline, *Settings*, *Command line* (`--locale`), *Features*

  The CLI does not validate `--locale`; typopo receives whatever is passed.

## What ships where

| Package | Built from | What goes in |
| --- | --- | --- |
| `.vsix` (Marketplace, Open VSX) | `vsce`, which runs `vscode:prepublish` | everything not listed in `.vscodeignore`; `dist/cli.cjs` is excluded there |
| npm (`typopo-vscode` bin) | `npm pack`, which runs `prepack` | only what `.npmignore` lets through: `dist/cli.cjs`, `CHANGELOG.md`, `README.md`, `LICENSE.txt`, `package.json` |

A new top-level file ships in the `.vsix` unless `.vscodeignore` lists it. `.npmignore` is a whitelist, so a new file stays out of the npm package by default.

## Where everything else lives

| Path | Contents |
| --- | --- |
| `src/test/unit/` | Vitest, one file per processor |
| `src/test/integration/` | Mocha inside a downloaded VS Code (`@vscode/test-electron`), run from `out/` |
| `src/test/fixtures/` | `test-data.ts` and the `md-`/`mdc-` source and fixed documents |
| `dist/` | esbuild output, gitignored |
| `out/` | tsc output for the integration tests, gitignored |
| `CHANGELOG.md` | one section per version. Format and what goes in: `implementation.md` (*CHANGELOG*) |
| `temp/` | gitignored scratch |

## Agent instructions

`AGENTS.md` (loaded on every task; `CLAUDE.md` points at it), the rule files in `.claude/rules/` and the skills in `.claude/skills/` describe this repo. They restate source files and rot silently. When you change a file on the left, check the file on the right in the same change:

| Changing | Check |
| --- | --- |
| the processor list in `src/extension.ts`, a processor's entry function | this file: *Where a change goes*; `implementation.md`: *Extension or typopo library* and *Writing tests* |
| `contributes.configuration` in `package.json`, `src/cli.ts` options | this file: *Registering new code*; for the CLI, `typopo-vs-release-notes`: `compare-examples.mjs` |
| the layout of `src/test/` | this file: *Where everything else lives*; `implementation.md`: *Writing tests* |
| `applyReplacements()` in `src/processors/text-processor.ts` | this file: *Where a change goes*; `implementation.md`: *Emitting replacements* |
| `.vscodeignore`, `.npmignore`, `esbuild.config.mjs` | this file: *What ships where*; `AGENTS.md`: the opening paragraph |
| `engines.vscode`, the `version` in `run-integration-tests.ts` | `AGENTS.md`: the `@types/vscode` gotcha; `typopo-vs-update-dependencies`: *Minimum VS Code version* |
| `package.json` scripts | `verification.md`; `typopo-vs-update-dependencies` (it runs the checks) |
| `.husky/*`, `package.json` lint-staged, `.prettierrc`, `.editorconfig`, `eslint.config.mjs` | `verification.md`: *What runs without you*; for `.prettierrc`, `comments.md`: *Running text, not hard wraps* |
| `.github/workflows/*`, `pnpm-workspace.yaml` | `verification.md`: *What runs without you*; `AGENTS.md`: the lint and pnpm gotchas; `typopo-vs-update-dependencies`: the Node floor |
| a rule or skill file renamed or added | the tables in `AGENTS.md`; the skills that read or name it |

Verify each claim against the source, not against another document.
