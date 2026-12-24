---
paths:
  - "src/**"
---

# Writing comments

A comment tells the reader what the code cannot: what the parser hands over, which text must stay untouched and why, the order things have to run in. It does not retell the code.

## What to comment

- **Comment what a reader would miss.** How remark represents the syntax (a blockquote marker is inside a text node's position but not in its value), what VS Code or typopo expects (typopo needs a word on both sides of a space to apply a non-breaking space), which offsets a function works in, why two passes cannot overlap, a trade-off and the case it gives up.
- **Do not restate the logic.** If the comment says what the next lines do, delete it. A well-named function needs no comment at all.
- **Not every function gets a JSDoc.** Exported functions, interfaces and the functions with a non-obvious job do. A small helper whose name says it all does not.
- **A complex algorithm gets an introduction**, not a commentary: the idea in a few sentences or steps, then the code. Explain a decision once, where it is made, and point to it from elsewhere by function name, never by a section heading or a phrase from another comment: those change and the pointer silently breaks.
- **Leave typography to typopo.** Why a mark becomes an apostrophe or a locale spaces a dash is explained in the typopo repository. Here, say only what the extension does to give typopo the right text.
- **Brief.** If the comment is longer than the code it describes, it is probably retelling it. Cut it to the parts a reader could not work out.
- **No history and no plans.** Not how the code used to be, which review settled it, task numbers, or what may be added one day. That belongs in the commit message, the CHANGELOG or an issue. Say what holds now and why.

## Running text, not hard wraps

Write each paragraph as one line and let the editor wrap it, in JSDoc and in `//` comments alike. Do not break lines at 100 characters or any other width: `printWidth` in `.prettierrc` is for code, and Prettier does not reflow comments. Break a line only where the structure needs it: a new paragraph, a list item, a section heading, an example.

## JSDoc

The block has no leading `*` on each line. The editor adds one when you press Enter inside `/**`; remove it. The block starts with one sentence on what the function does, then optional sections, then the tags. A file header that describes the module as a whole has the same form.

```ts
/**
  Collect the replacements that fix the prose of a parsed Markdown document

  Context
  Runs on the whole document or on one selection, so offsets count from the start of the text it was given.

  Example
  [odkaz "tady"...](https://a.cz/b...) ↓
  [odkaz „tady“…](https://a.cz/b...) (cs)

  @param documentText - the text the AST was parsed from; offsets point into it
  @returns replacements that do not overlap
*/
```

A field of an interface, or anything else that needs one sentence, takes one line: `/** Zero-based offset where the replacement starts */`.

### Sections

All optional. Use one when it helps the reader, not to fill a template. A section is a heading on its own line, then its text.

| Section | For |
| --- | --- |
| `Example` / `Examples` | input → output, see below; not the `@example` tag |
| `Context` | who calls the function, what its input already holds, what its offsets are relative to |
| `Assumptions and Limitations` | what must be true of the input; what the function knowingly gets wrong |
| `Exceptions` | the syntax the function deliberately leaves alone, and where it is handled instead |
| `Algorithm` | the steps, numbered `[1]`, `[2]`, …; the code marks each with `// [1]` where it starts |

A step in *Algorithm* may hold several cases with their reasons and examples, indented under it. The reasons live there, so the code carries only the `// [n]` marker, not a comment that repeats or points back to the JSDoc.

### Examples

- One line when it fits: `"ahoj"... → „ahoj“… (cs)`. When it is longer, put the output on the next line, so the characters line up and the difference shows.
- Keep an example under 50 characters. Cut it to the part that shows the rule.
- Show the Markdown or MDC source, with the syntax that must survive. Use a cs or de-ch example where the output differs by locale, and name the locale.
- **Never start a line with `*`.** TypeScript strips it, so `*v* lese` shows as `v* lese` in the editor's hover, with no warning. Wrap the example in backticks.
- Write a non-breaking space as `⍽`, as the `--check` report does. A literal one looks like a space.
- Show the output, not the input alone, and check it: run the input through `node dist/cli.cjs --check` and write what it returns today.

### Tags

`@param name - description` and `@returns description`, without types: TypeScript has them. Write a tag only when it says something the name and the type do not, such as what an offset is relative to. A function whose parameters explain themselves has no tags.

## Inline comments

Inside a function, a comment marks an algorithm step (`// [2]`) or explains a line that would otherwise look wrong: an order that matters, a special case, a dummy value. Keep it to a line or two.
