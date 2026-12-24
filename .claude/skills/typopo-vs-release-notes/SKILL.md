---
name: typopo-vs-release-notes
description: >
  Use this skill to turn the current version's section in typopo-vscode's CHANGELOG.md into release notes before a release of the extension and the command-line tool: drop the edge cases, merge related fixes, rewrite each item as a short title with a checked example, keep the dependency lines, then add a summary if the release is large. Triggers include: "prepare the extension's release notes", "shape the typopo-vscode changelog for X.Y.Z", "clean up the changelog before release", "/typopo-vs-release-notes". Stops for the owner's pick on the triage. Never stages or commits.
argument-hint: [version, the top section of CHANGELOG.md by default]
---

# Release notes

During development every change gets its own CHANGELOG line (`.claude/rules/implementation.md`, *CHANGELOG*) with the input, both outputs and the limits. That is the raw material. Before a release this skill reshapes the current version's section into notes a user can skim.

**Touch only the current version's section.** Released versions stay as they are, even when their style differs. If the top section is already released, stop and say there is nothing to shape.

**Small releases stay small.** Many releases here only bump packages. If the section holds nothing but `### 📦️ Updates`, check it against step 5 and finish.

## 1. Triage

Read the section and sort every item into keep or drop. Show it as one table (item, the CHANGELOG line it came from, keep/drop, the heading it goes under) and **stop for the owner's answer**.

Drop:

- **Edge cases**: Markdown or MDC people rarely write.
- **Narrow variants** of a kept item: the same fix in a further context (in a heading, in a blockquote, inside a component). The kept item covers them.
- **Bugs that never shipped**: a fix to something this same version introduced.

Keep what people meet in ordinary documents, and every change to a setting, a CLI flag, an exit code, a supported file type or the minimum VS Code version. Mark a borderline item as such and let the owner decide. Name any behaviour that is gone, even when the notes then leave it out; a removed setting or flag goes under `### 💥 Breaking changes`.

## 2. Cut and merge

From every kept item, cut the limits of the fix, idempotency remarks and internal names (tokens, replacements, passes, function names). Merge nuanced variations of one fix into one item.

Reuse the headings already in the file. Add `####` subheadings only when one heading holds too many items to skim, grouped by what the user sees: *Markdown*, *Nuxt Content components*, *Frontmatter*, *Command line*.

## 3. Write each item

A short title that says what works now, then an example where there is something to show:

```md
- A non-breaking space is added after a one-letter word in bold or italics\
  en-us: `*a* word` → `*a* word`\
  cs: `*v* lese` → `*v* lese`
```

- **Input → output only.** The title says it was wrong before; the old output is noise.
- **Show the Markdown or MDC source**, since the syntax around the text is usually the point.
- **One example is enough when the fix does not depend on the language**, as most fixes here do not. When the output differs by locale, give an en-us line, then a cs line, each in its own language.
- **Keep an example short**, under about 50 characters where possible. Use a fenced block when it needs several lines.
- **A setting or flag** is named exactly as the user types it, with its default.
- **Say where it applies** when it is only one of the two: "in the editor" or "on the command line". An unmarked item applies to both.
- **No example** where there is nothing to show (packaging, editor behaviour).

## 4. Check every example

Every example must be fixed by this release, and its output must be what the build returns now, character for character.

```sh
pnpm build
node .claude/skills/typopo-vs-release-notes/compare-examples.mjs temp/release-cases.json
```

The cases file is a JSON array of `["locale", "input"]`, with an optional third item for CLI flags: `["en-us", "---\ntitle: One...\n---\n", ["--frontmatter-keys", "title"]]`. The script downloads the last released command-line tool from npm, because `dist/` is not committed here, and runs it and the current build on every case. Pass a version as the second argument to compare against another release; the tool exists since 2.3.0. A flag the released version does not know, such as one added in this release, stops the script with an error: leave those cases out, run them on `node dist/cli.cjs` alone, and say so in the report.

Replace any example marked `UNCHANGED`: it does not show the fix. Copy the outputs from the script, never retype them; it prints a non-breaking space as `⍽`, which must be a real U+00A0 in the notes.

The script covers Markdown, MDX and MDC. Selections, settings and other file types exist only in the editor: rely on the integration test that covers the change, and say in the report that the example was not compared.

## 5. Updates

- **typopo** is user-facing: it changes what the extension outputs. Keep its line with the link to typopo's release notes, and check that the version matches `package.json`. Do not copy typopo's fixes here; the link carries them.
- Keep `Bump devDependencies to their latest versions` as it is, if the section has it.
- Keep other maintenance only when a user notices it directly, such as a smaller package, and check the claim before writing it. Drop refactors, renames and test changes.

## 6. Summary

Last, once the owner has agreed to everything else, and only when the release has more than a handful of items: a short paragraph under the version heading, as in 2.0.0. Open with one sentence on the theme of the release, then short sentences with one idea each, saying what holds now. Pick the two or three changes users notice most and leave the rest to the lists. No internal names, no examples.

## 7. Finish

- Write the section with the file's CRLF line endings.
- Check that the version in the heading matches `version` in `package.json`, and that the heading has a date. Report a mismatch; the version and the date are the owner's.
- Report what was dropped, what was merged, and any example that was not compared or that changed from the raw lines.
- **Never stage or commit.** Leave the working tree for the owner.
