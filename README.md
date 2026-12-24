# Typopo extension for VS Code

![GitHub package.json version](https://img.shields.io/github/package-json/v/surfinzap/typopo-vscode?color=7b00cb&style=flat)
![GitHub](https://img.shields.io/github/license/surfinzap/typopo-vscode?color=7b00cb&style=flat)
[![Follow](https://img.shields.io/twitter/follow/typopo_app.svg?style=social&label=Follow%20Typopo)](https://twitter.com/intent/follow?screen_name=typopo_app)

> Fix frequent microtypography errors in multiple languages in VS Code with Typopo. Write neat texts without bothering about typography rules. Typopo works for English, German, Swiss German, Slovak, Czech and Rusyn language.



## Fix typos in code

![Fixing microtypography in VS Code](assets/typopo--vs-code-animation--html.gif)

Fix your texts with Typopo, so you don’t need to escape \\"dumb quotes\\" or place \&nbsp;. Typopo will place all the relevant characters for you.



## Fix typos in Markdown notes

![Fixing microtypography in VS Code](assets/typopo--vs-code-animation--md.gif)

Write neat notes without bothering about all the typography rules.



## Contents

- [Typopo extension for VS Code](#typopo-extension-for-vs-code)
  - [Fix typos in code](#fix-typos-in-code)
  - [Fix typos in Markdown notes](#fix-typos-in-markdown-notes)
  - [Contents](#contents)
  - [Use](#use)
  - [Settings](#settings)
  - [Command line](#command-line)
  - [Features](#features)
  - [Further use](#further-use)
  - [News \& Releases](#news-releases)
  - [Support](#support)
  - [Feedback](#feedback)
  - [License](#license)



## Use

1. Select the text you wish to fix (or place a cursor on a line you wish to fix)
2. Fix it, either by `Typopo: Fix Typos` via the menu or `Ctrl+Alt+T` (Win) or `Ctrl+Cmd+T` (Mac).



## Settings

You can:
- set a default language for typography rules:
  - English
  - German
  - Swiss German
  - Rusyn
  - Czech
  - Slovak
- choose to keep/remove empty lines
- list frontmatter keys to fix in Markdown files (`typopo.frontmatterKeys`), e.g. `title` and `description`
- list component props to fix in Markdown files (`typopo.componentProps`), e.g. `title` and `label`

**Note:** Typopo automatically detects markdown files (`.md`, `.mdx`, `.mdc`) and preserves markdown syntax: code blocks, tables, formatting, YAML/TOML frontmatter, and component props.

Frontmatter is left unchanged by default. To fix the values that are prose, add their keys in *Settings → Extensions → Typopo → Frontmatter Keys* (*Add Item*), or in `settings.json`:

```json
"typopo.frontmatterKeys": ["title", "description"]
```

Only top-level YAML keys with a plain or single-quoted value are fixed, and only when your selection includes the frontmatter from the start of the file (e.g. Select All). Double-quoted values, lists, nested keys and multi-line values are left as they are.

Component props, such as `title` in `::card{title="…" date="2026-01-31"}`, are left unchanged by default too, because they can hold data. To fix the ones that are prose, list them in *Settings → Extensions → Typopo → Component Props*, or in `settings.json`:

```json
"typopo.componentProps": ["title", "label"]
```

A listed prop is fixed in every component. Only double-quoted values in `{…}` are fixed, and names must match exactly: `title` does not cover the bound `:title`. Single-quoted values and props in a component’s YAML block are left as they are.



## Command line

The Markdown processing of the extension can also run from a terminal, on `.md`, `.mdx`, and `.mdc` files:

```
typopo-vscode [--check] [--locale en-us] [--remove-lines] [--frontmatter-keys title,description] [--component-props title,label] <files or directories…>
```

- a directory means every `.md`, `.mdx`, and `.mdc` file directly in it
- `--check` writes nothing, lists the lines that would change, and exits with 1 if there are any
- `--locale` takes the same values as the language setting: `en-us`, `de-de`, `de-ch`, `cs`, `sk`, `rue`

To use it in a project, install it as a dev dependency:

```
pnpm add -D typopo-vscode
```

(or `npm install -D typopo-vscode`, `yarn add -D typopo-vscode`)

Then run it with `pnpm typopo-vscode --check docs`, or add scripts to your `package.json`:

```json
"scripts": {
  "typos": "typopo-vscode docs README.md",
  "typos:check": "typopo-vscode --check docs README.md"
}
```

To try it without installing, run `pnpm dlx typopo-vscode --check README.md` (or `npx typopo-vscode …`).



## Features

Typopo fixes microtypography hiccups in:
- English
- German
- Swiss German
- Czech
- Slovak
- Rusyn

Typopo fixes punctuation:
- double quotes (and accidentally typed punctuation related to the use of double quotes)
- direct speech introduction (colon/comma before opening double quotes)
- double primes
- single quotes (with an assumption they are used as [secondary](https://en.wikipedia.org/wiki/Quotation_mark#Summary_table_for_various_languages) and in pairs)
- single primes
- apostrophes
- hyphens & dashes
  - between words with a proper spacing per locale
  - between ordinal and cardinal numbers (e.g. 1–3 eggs)
  - within date (e.g. 2020–08–04)
  - between percentage range (e.g. 20–30 %)
- period & ellipsis

Typopo fixes whitespace characters:
- removes extra white spaces
  - at the beginning and the end of sentences (leading and trailing spaces)
  - between words and paragraphs
  - before or after punctuation (where applicable)
  - around an ellipsis and an aposiopesis (where applicable)
  - between a number sign (#) and a number
  - before ordinal indicators (e.g. 1 st → 1st)
- removes empty lines
- fixes non-breaking spaces
  - removes a nbsp between multi-letter words
  - replaces a space with a nbsp
    - after one-word prepositions
    - around “×”,
    - after “&”, “§”, “¶”, “©”, “℗”, “№”
    - after cardinal numbers
    - after ordinal numbers
    - after ordinal Roman numerals
    - before single capital letters that are part of the phrase (e.g. Project X)
    - after name initials (e.g. Philip K. Dick)
    - after common single-word and multiple-word abbreviations
    - before % (percent), ‰ (per mille), ‱ (per myriad)

Typopo fixes words:
- accidental uPPERCASE
- the spelling of e.g., i.e., a.m. and p.m.
- ISSN and ISBN formatting

Typopo fixes symbols:
- multiplication sign (2 x 3 → 2 × 3)
- copyright ((c)2020 → © 2020)
- sound recording copyright ((p)2020 → ℗ 2020)
- registered trademark (Brand(r) → Brand®)
- service mark (Brand(sm) → Brand℠)
- trademark (Brand(tm) → Brand™)
- plus-minus sign (+-, -+ → ±)
- square and cube exponents (e.g. 100 µm² → 100 µm², 50 km³ → 50 km³)



## Further use

- [Typopo as a free web app](https://typopo.org)
- [Typopo as an NPM package](https://www.npmjs.com/package/typopo)
- [Typopo’s source code at Github](https://github.com/surfinzap/typopo)



## News & Releases

Check out the [Release notes](https://github.com/surfinzap/typopo/releases), or [typopo_app on X](https://x.com/typopo_app).



## Support

If you love Typopo and you find it helpful, [buy me a coffee](https://ko-fi.com/branosandala). Or, give it a nice starry review here at marketplace.

Your support will let me continue improving Typopo ecosystem—[the app](https://typopo.org), [NPM package](https://www.npmjs.com/package/typopo) and [VS Code Extension](https://marketplace.visualstudio.com/items?itemName=brano.typopo-vscode). Thanks!



## Feedback

Have you found a bug? Do you have an idea for a feature request? You’re more then welcome to [submit an issue here on GitHub](https://github.com/surfinzap/typopo-vscode/issues/new/choose).

If you prefer to reach out me via email, feel free to drop me a line at <help@typopo.org>.



## License

Licensed under MIT license. (See [LICENSE.txt](LICENSE.txt).)
