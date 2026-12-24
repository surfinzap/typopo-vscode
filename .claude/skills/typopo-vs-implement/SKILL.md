---
name: typopo-vs-implement
description: >
  Use this skill to fix a bug or add a feature in typopo-vscode, the VS Code extension and command-line tool: Markdown, MDX, MDC and frontmatter handling, selections, settings, CLI flags, with tests and a CHANGELOG line. Triggers include: "the extension breaks this Markdown", "typopo-vscode outputs X but should output Y", "fix this MDC case", "add a setting", "add a CLI flag", "/typopo-vs-implement", or any request to change behaviour in this repo's src/. First settles whether the bug belongs here or in the typopo library. Explains options and waits for the owner's pick before implementing. Stops before committing.
argument-hint: [the input, today's output and the expected output, or a task file]
---

# Implement

Fix a bug or add a feature in typopo-vscode. The rule files are the authority: read `.claude/rules/implementation.md`, `.claude/rules/structure.md`, `.claude/rules/comments.md` and `.claude/rules/verification.md` now, and follow them rather than this summary.

## 1. Reproduce, and find whose bug it is

Run the input through both layers and place the bug with the table in `implementation.md` (*Extension or typopo library*).

- **The typopo library's bug: stop.** Report the input, the locale and both outputs, and point to the `typopo-implement` skill in the typopo repository.
- **The case cannot be reproduced: stop** and say so.
- Otherwise find the function that produces the output and read its module end to end before proposing anything. For a feature, read the module it lands in.

## 2. Explain and prototype

Follow *Explain before choosing* and *Prototype, then revert* in `implementation.md`: plain explanation, each option prototyped on the real code and then reverted, results as one table, a recommendation with its reasons.

**Stop here and wait for the owner to pick an option.** Do not implement before that, even when one option looks obvious.

## 3. Implement

The chosen option only, then the tests, the CHANGELOG line and, if it needs one, the README change, per `implementation.md`.

## 4. Verify

Run every check in `verification.md`, in order, including the integration tests when it says the change needs them. Re-run the case from step 1 on the new build.

## 5. Report

Once, at the end:

- files changed
- the table of inputs, old output and new output
- which checks passed, with the test counts, and any that were not run
- whether `README.md` changed, or why it did not need to
- which agent instruction files you checked or updated (`structure.md`, *Agent instructions*)
- the suggested commit message

**Never stage or commit.** Leave the working tree for the owner.
