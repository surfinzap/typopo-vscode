---
paths:
  - "src/**"
---

# Implementing a fix or a feature

## The process

1. **One issue at a time.** Do not bundle a second fix into the first, even when it sits in the same function.
2. **Find whose bug it is.** See *Extension or typopo library* below. A bug in the library is not fixed here.
3. **Explain before choosing.** State the problem and the options in plain terms: input → output today → what it should be. Show the Markdown or MDC source, and use cs or de-ch text where the output differs by locale. Say what each option is for and what it changes (behaviour, tests, diff size); no internal labels.
4. **Prototype, then revert.** Try each option on the real code, run the examples and `pnpm test`, then revert only your own prototype edits. Show the results as one table: each input as a row, a column for today's output and one per option. Add rows for what must not change: inline code, code blocks, HTML, URLs, component names, frontmatter without listed keys. The owner leans towards the narrowest fix when a broader one risks side effects.
5. **Implement only the option the owner picks.** What new code must be registered in: `structure.md` (*Registering new code*).
6. **Tests:** see *Writing tests* below.
7. **CHANGELOG** and **README:** see their sections below.
8. **Verify** per `verification.md`. That includes checking the agent instructions that `structure.md` maps to the files you changed.
9. **Suggest a commit message** at the end: one imperative line, the first sentence of the CHANGELOG line.

## Extension or typopo library

The extension decides **which** text reaches typopo; the typopo library decides **how** that text is fixed. A typography rule patched here would leave the library, the web app and every plain-text file wrong.

Compare both layers for the affected locale. Put the input in a file under `temp/`, not on the command line, where the shell eats quotes and backslashes:

```sh
pnpm build
node dist/cli.cjs --check --locale cs temp/case.md   # what the extension does with Markdown, MDX and MDC
node temp/case.mjs                                   # a scratch script: fixTypos() from 'typopo' on the prose alone
```

| `fixTypos()` on the prose alone | The extension | The bug is in |
| --- | --- | --- |
| wrong | wrong in the same way | the typopo library; it is fixed in the typopo repository and arrives here as a version bump |
| right | wrong | this repo: tokenizing, the context added around inline formatting, offsets, or the parser |
| right | right | the editor layer: selections, the processor chosen, a setting. The CLI cannot show these; reproduce them in `src/test/integration/` |

A file that is not Markdown goes to `fixTypos()` whole, so wrong output there is almost always the library's.

## Emitting replacements

Replacements are applied from the end of the text by offset, and nothing checks for overlap: two that overlap garble the text without an error. A change that emits new replacements must not cover text that another pass already replaces.

## Writing tests

- Add the case to the unit test of the processor you changed, in `src/test/unit/processors/`, as an `input: expected` entry in the `describe` it fits. The names say `(SHOULD change)` or `(should NOT change)`; a fix usually needs one of each.
- **Cover the path that ships.** The editor and the CLI both call `processMdcText()`. `markdown-processor.test.ts` calls `processMarkdownText()`, which only tests use and which parses without remark-mdc, so a case that passes there can still fail for users. Cover a Markdown fix through `processMdcText()` as well.
- Check that a second run changes nothing, as *Idempotency* in `frontmatter-processor.test.ts` does.
- A change to `src/extension.ts`, `selection-helper.ts` or a setting needs an integration test in `src/test/integration/suite/extension.test.ts`.
- The `md-` and `mdc-` fixtures are read by the unit and the integration suites. Extend a source and its fixed document together.
- Mind the literal non-breaking spaces: `AGENTS.md` (*Gotchas*).

## Comments

How to write comments and JSDoc: `comments.md`. Comments you write or change follow it, even where the older ones around them do not yet; leave the rest of the file as it is.

## CHANGELOG

- A version is `## X.Y.Z // YYYY-MM-DD`, then sections with an emoji heading (`### ✨ New features`, `### 🐛 Fixes`, `### 📦️ Updates`; reuse the ones already in the file).
- **Write only in the unreleased version**, at the top. A version with a git tag is released and stays as it is. If the top one is released, ask the owner for the next version.
- **A fix or a feature gets one line** with the input, the old output, the new output and the limits of the fix. This is raw material: before a release, `typopo-vs-release-notes` reshapes the section, so a released one looks different.
- **A package bump goes under Updates**, in the wording of earlier sections. A typopo release that adds a locale is a feature and goes under New features, as in 2.2.0.

## When the README changes

A fix rarely changes `README.md`. A new setting, flag, file type or locale does (`structure.md` lists the sections), and so does a change to what the *Settings* note says is preserved. The *Features* list describes the typopo library and changes with a typopo release, not with a fix here. Verify the claim against the source, not against the CHANGELOG.
