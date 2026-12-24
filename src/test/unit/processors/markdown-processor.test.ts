import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

import { processMarkdownText } from '../../../processors/markdown-processor';
import { applyReplacements, TypopoConfig } from '../../../processors/text-processor';
import { rawTextProcessorTestSet } from '../../fixtures/test-data';

const defaultConfig: TypopoConfig = {
  removeLines: false,
};

describe('Markdown Processor / Assertion Tests', () => {
  describe('Code block preservation (should NOT change)', () => {
    const testCases: Record<string, string> = {
      // Inline code
      '`"code quotes"`':                   '`"code quotes"`',
      'text `"inline code"` text':         'text `"inline code"` text',
      'Multiple `"code"` blocks `"here"`': 'Multiple `"code"` blocks `"here"`',

      // Fenced code blocks
      '```\n"code block"\n```':                 '```\n"code block"\n```',
      '```javascript\nconst x = "value";\n```': '```javascript\nconst x = "value";\n```',

      // Inline code within quoted fragment
      '"word `"inline code"` word"': '“word `"inline code"` word”',

      // Nbsp test
      'a `code`': 'a `code`',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve: ${input.substring(0, 50)}...`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Table preservation', () => {
    const testCases: Record<string, string> = {
      // Tables should be completely preserved, tableCell content should change
      '| "Header" | "Value" |\n|----------|----------|\n| "data" | "more" |':
        '| “Header” | “Value” |\n|----------|----------|\n| “data” | “more” |',

      '| Column |\n|--------|\n| "test" |': '| Column |\n|--------|\n| “test” |',

      // inline code in table
      '| Column |\n|--------|\n| `"test"` |': '| Column |\n|--------|\n| `"test"` |',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve table: ${input.substring(0, 30)}...`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('YAML frontmatter preservation (should NOT change)', () => {
    const testCases: Record<string, string> = {
      '---\ntitle: "Test"\nauthor: "John"\n---': '---\ntitle: "Test"\nauthor: "John"\n---',

      '---\ntitle: "My "Post""\n---\n\nContent with "quotes".':
        '---\ntitle: "My "Post""\n---\n\nContent with “quotes”.',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve frontmatter: ${input.substring(0, 30)}...`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('TOML frontmatter preservation (should NOT change)', () => {
    const testCases: Record<string, string> = {
      '+++\ntitle: "Test"\nauthor: "John"\n+++': '+++\ntitle: "Test"\nauthor: "John"\n+++',

      '+++\ntitle: "My "Post""\n+++\n\nContent with "quotes".':
        '+++\ntitle: "My "Post""\n+++\n\nContent with “quotes”.',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve frontmatter: ${input.substring(0, 30)}...`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('raw HTML preservation (should NOT change)', () => {
    const testCases: Record<string, string> = {
      '"quotes" <p id="id">"quotes"</p> "quotes"': '“quotes” <p id="id">“quotes”</p> “quotes”',

      '<html><p id="id">"quotes"</p></html>': '<html><p id="id">"quotes"</p></html>',

      '<a href="id">"quotes"</a>':          '<a href="id">“quotes”</a>',
      '<div id="test">"quoted text"</div>': '<div id="test">"quoted text"</div>',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve frontmatter: ${input.substring(0, 30)}...`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Quote conversion in regular text (SHOULD change)', () => {
    // Use shared test data from test-data.ts
    for (const [input, expected] of Object.entries(rawTextProcessorTestSet)) {
      it(`should convert quotes: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Quote conversion in headings (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      '# Heading with "quotes"':              '# Heading with “quotes”',
      '## Sub-heading test...':               '## Sub-heading test…',
      '### Heading "with" multiple "quotes"': '### Heading “with” multiple “quotes”',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should convert quotes in heading: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Fix typos in inline styles (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      '*"italic quotes"*':             '*“italic quotes”*',
      '**"bold quotes"**':             '**“bold quotes”**',
      '***"bold italic quotes"***':    '***“bold italic quotes”***',
      'Text with *"emphasized"* word': 'Text with *“emphasized”* word',
      '_"italic quotes"_':             '_“italic quotes”_',
      '__"bold quotes"__':             '__“bold quotes”__',
      '___"bold italic quotes"___':    '___“bold italic quotes”___',
      'Text with _"emphasized"_ word': 'Text with _“emphasized”_ word',
      '~~"delete"~~':                  '~~“delete”~~',
      'word ~~"delete"~~ word':        'word ~~“delete”~~ word',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should convert quotes in emphasis: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Fix typos around inline styles (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // nbsp after a single-letter preposition test before inline styles
      'a *code*':     'a *code*',
      'a **code**':   'a **code**',
      'a ***code***': 'a ***code***',
      'a _code_':     'a _code_',
      'a __code__':   'a __code__',
      'a ___code___': 'a ___code___',
      'a ~~delete~~': 'a ~~delete~~',
      'a `code`':     'a `code`',

      // nbsp test after inline styles
      '*a* code': '*a* code',

      // em dash spacing after inline styles
      '**something** - removed': '**something**—removed',

      // false positive (multi-char words and no nbsp)
      'no *code*':     'no *code*',
      'no **code**':   'no **code**',
      'no ***code***': 'no ***code***',
      'no _code_':     'no _code_',
      'no __code__':   'no __code__',
      'no ___code___': 'no ___code___',
      'no ~~delete~~': 'no ~~delete~~',
      'no `code`':     'no `code`',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should convert quotes in emphasis: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Link text processing (SHOULD change text, preserve URL)', () => {
    const testCases: Record<string, string> = {
      '[link with "quotes"](http://example.com)':     '[link with “quotes”](http://example.com)',
      '[text "quotes"](http://example.com/"path")':   '[text “quotes”](http://example.com/"path")',
      'a [text "quotes"](http://example.com/"path")':
        'a [text “quotes”](http://example.com/"path")',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should process link text: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Blockquote processing (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      '> "quoted text"':                      '> “quoted text”',
      '> She said "hello"':                   '> She said “hello”',
      '> Multiple\n>\n> lines with "quotes"': '> Multiple\n>\n> lines with “quotes”',
      '> Multiple\n> lines with "quotes"':    '> Multiple\n> lines with “quotes”', // consecutive is likely a false md syntax, but we need to preserve it anyway, as we don't know user's intent

      // nesting
      '>> "quoted text"':  '>> “quoted text”',
      '> > "quoted text"': '> > “quoted text”',

      // spaces/tabs upfront
      '  > "quoted text"':                          '  > “quoted text”',
      '  > She said "hello"':                       '  > She said “hello”',
      '  > Multiple\n  >\n  > lines with "quotes"': '  > Multiple\n  >\n  > lines with “quotes”',
      '  > Multiple\n  > lines with "quotes"':      '  > Multiple\n  > lines with “quotes”', // consecutive is likely a false md syntax, but we need to preserve it anyway, as we don't know user's intent
      '  - > Multiple\n  - > lines with "quotes"':  '  - > Multiple\n  - > lines with “quotes”',

      // tabs should be only used in code blocks (CommonMark specs); thus this is not fixed
      '\t\t> "quoted text"': '\t\t> "quoted text"',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should process blockquote: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('List item processing (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      '- item with "quotes"':      '- item with “quotes”',
      '* another "item"':          '* another “item”',
      '1. numbered "item"':        '1. numbered “item”',
      '- item\n  - nested "item"': '- item\n  - nested “item”',
      '- item\n\t- nested "item"': '- item\n\t- nested “item”',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should process list item: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Image alt text processing (SHOULD change alt text only)', () => {
    const testCases: Record<string, string> = {
      '![Alt "text"](url)':              '![Alt “text”](url)',
      '![Image...](http://example.com)': '![Image…](http://example.com)',
      '!["Title"](url)':                 '![“Title”](url)',
      '![](url)':                        '![](url)',
      '![Alt "text"](url "title")':      '![Alt “text”](url "title")',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should process image alt: ${input}`, () => {
        const replacements = processMarkdownText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Comprehensive markdown fixture test', () => {
    it('should correctly process complete markdown document', () => {
      const fixturesPath = join(__dirname, '../../fixtures');
      const source = readFileSync(join(fixturesPath, 'md-source.md'), 'utf-8');
      const expected = readFileSync(join(fixturesPath, 'md-fixed.md'), 'utf-8');

      const replacements = processMarkdownText(source, 'en-us', defaultConfig);
      const result = applyReplacements(source, replacements);

      expect(result).toBe(expected);
    });
  });
});
