import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

import { processMdcText } from '../../../processors/mdc-processor';
import { applyReplacements, TypopoConfig } from '../../../processors/text-processor';

const defaultConfig: TypopoConfig = {
  removeLines: false,
};

const propsConfig: TypopoConfig = {
  removeLines:    false,
  componentProps: ['title', 'message', 'label', 'name'],
};

describe('MDC Processor / Assertion Tests', () => {
  describe('Block component structure (should NOT change)', () => {
    const testCases: Record<string, string> = {
      // Opening and closing delimiters are preserved as-is
      '::card\nContent\n::':  '::card\nContent\n::',
      '::alert\nContent\n::': '::alert\nContent\n::',

      // Component names must not be touched (including PascalCase and kebab-case)
      '::ProseCard\nContent\n::':    '::ProseCard\nContent\n::',
      '::my-component\nContent\n::': '::my-component\nContent\n::',

      // Leaf directives (no content block) preserved entirely
      '::divider{}':            '::divider{}',
      '::spacer{size="large"}': '::spacer{size="large"}',

      // Empty slot does not cause errors
      '::card\n\n::': '::card\n\n::',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve: ${input.substring(0, 50)}`, () => {
        const replacements = processMdcText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Slot content (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Ellipsis
      '::card\nword...\n::':              '::card\nword…\n::',
      '::note\nSentence ending.....\n::': '::note\nSentence ending…\n::',

      // Smart double quotes
      '::card\nShe said "hello"\n::': '::card\nShe said “hello”\n::',
      '::note\n"quoted text"\n::':    '::note\n“quoted text”\n::',

      // Quotes and ellipsis combined
      '::card\nA "great" example...\n::': '::card\nA “great” example…\n::',

      // Heading inside component
      '::card\n# Heading...\n::': '::card\n# Heading…\n::',

      // List inside component
      '::card\n- Item one...\n- Item two...\n::': '::card\n- Item one…\n- Item two…\n::',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix slot content: ${input.substring(0, 50)}`, () => {
        const replacements = processMdcText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Prop string values (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Single string prop — ellipsis in value
      '::card{title="Hello..."}\nContent\n::': '::card{title="Hello…"}\nContent\n::',

      // Multiple string props — each value processed independently
      '::alert{type="info" message="Check this..."}\nContent\n::':
        '::alert{type="info" message="Check this…"}\nContent\n::',

      // Both prop value and slot content fixed in the same component
      '::callout{title="Before you begin..."}\nSee the guide...\n::':
        '::callout{title="Before you begin…"}\nSee the guide…\n::',

      // Leaf directive — prop processed, no slot
      '::divider{label="Section..."}': '::divider{label="Section…"}',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix prop string value: ${input.substring(0, 60)}`, () => {
        const replacements = processMdcText(input, 'en-us', propsConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Bare / boolean props (should NOT change)', () => {
    const testCases: Record<string, string> = {
      // Bare boolean props are never processed
      '::card{no-border}\nContent\n::': '::card{no-border}\nContent\n::',
      '::card{open}\nContent\n::':      '::card{open}\nContent\n::',

      // Mix of bare and string props — only string value changes, bare flag is unchanged
      '::card{no-border title="A card..."}\nContent\n::':
        '::card{no-border title="A card…"}\nContent\n::',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve bare prop: ${input.substring(0, 60)}`, () => {
        const replacements = processMdcText(input, 'en-us', propsConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Inline component bracket content (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Bracket content processed, surrounding paragraph text also processed
      'A :badge[New feature...] is available.': 'A :badge[New feature…] is available.',
      // Idempotency test for already fixed item
      'A :badge[New feature…] is available.':   'A :badge[New feature…] is available.',

      // Only bracket content has a typo; surrounding text is clean
      'See the :tooltip[Read more...] link.': 'See the :tooltip[Read more…] link.',

      // Nothing to fix — no-op
      'Check the :badge[stable] release.': 'Check the :badge[stable] release.',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix bracket content: ${input.substring(0, 60)}`, () => {
        const replacements = processMdcText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Inline component props (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Inline directive with only props (no bracket content)
      ':icon{name="arrow..."}': ':icon{name="arrow…"}',

      // Inline directive with both bracket content and props — both fixed
      'A :tooltip[See more...]{title="Extra info..."} link.':
        'A :tooltip[See more…]{title="Extra info…"} link.',

      // Inline directive within longer paragraph — surrounding text also processed
      'Paragraph text... and a :badge[item...]{label="More..."} inline.':
        'Paragraph text… and a :badge[item…]{label="More…"} inline.',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix inline prop: ${input.substring(0, 60)}`, () => {
        const replacements = processMdcText(input, 'en-us', propsConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Component props inside a prose block (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Inline component: heading, table cell, inline formatting, link
      '# Title :icon{label="b..."} end\n\nNext.':          '# Title :icon{label="b…"} end\n\nNext.',
      '| :icon{label="b..."} end |\n| - |\n\nNext.':
        '| :icon{label="b…"} end |\n| - |\n\nNext.',
      'Text *and :icon{label="c..."} here* end.\n\nNext.':
        'Text *and :icon{label="c…"} here* end.\n\nNext.',
      'Text [:icon{label="b..."}](u) end.\n\nNext.':
        'Text [:icon{label="b…"}](u) end.\n\nNext.',

      // Block component: list item, blockquote
      '- a...\n\n  ::note{title="b..."}\n  c\n  ::\n\nNext.':
        '- a…\n\n  ::note{title="b…"}\n  c\n  ::\n\nNext.',
      '> a...\n>\n> ::note{title="b..."}\n> c\n> ::\n\nNext.':
        '> a…\n>\n> ::note{title="b…"}\n> c\n> ::\n\nNext.',
      '- ::note{title="a..."}\n  ::\n\nNext.':
        '- ::note{title="a…"}\n  ::\n\nNext.',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix props once: ${input.substring(0, 60)}`, () => {
        const result = applyReplacements(input, processMdcText(input, 'en-us', propsConfig));
        expect(result).toBe(expected);
        expect(processMdcText(result, 'en-us', propsConfig)).toEqual([]);
      });
    }

    it('should keep a bound value of a block component in a list', () => {
      const input = `- a\n\n  ::note{:tags='["b..."]'}\n  ::`;
      const config = { ...propsConfig, componentProps: [':tags', 'tags'] };
      expect(processMdcText(input, 'en-us', config)).toEqual([]);
    });
  });

  describe('Only the listed component props (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Block component, inline component, component in a prose block
      '::item{title="a..." date="2013-11-08" id="OKhk3-JjDY0"}\n::':
        '::item{title="a…" date="2013-11-08" id="OKhk3-JjDY0"}\n::',
      '::note\n:icon{date="2013-11-08" label="a..."}\n::':
        '::note\n:icon{date="2013-11-08" label="a…"}\n::',
      'Text :badge[b...]{date="2013-11-08" label="a..."} end.':
        'Text :badge[b…]{date="2013-11-08" label="a…"} end.',
      '- a\n\n  ::item{date="2013-11-08" title="a..."}\n  ::':
        '- a\n\n  ::item{date="2013-11-08" title="a…"}\n  ::',

      // Names match exactly
      '::item{:title="a..." sub-title="b..." Title="c..." title="d..."}\n::':
        '::item{:title="a..." sub-title="b..." Title="c..." title="d…"}\n::',

      // Text inside a single-quoted value is not a prop
      [`::item{:html='<a title="a...">' title="b..."}\n::`]:      `::item{:html='<a title="a...">' title="b…"}\n::`,
      [`Text :item{:html='<a title="a...">' title="b..."} end.`]: `Text :item{:html='<a title="a...">' title="b…"} end.`,
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix listed props: ${input.substring(0, 60)}`, () => {
        const result = applyReplacements(input, processMdcText(input, 'en-us', propsConfig));
        expect(result).toBe(expected);
        expect(processMdcText(result, 'en-us', propsConfig)).toEqual([]);
      });
    }
  });

  describe('Component props without listed names (should NOT change)', () => {
    const testCases = [
      '::item{title="a..." date="2013-11-08"}\n::',
      '::note\n:icon{label="a..."}\n::',
      'Text :badge[b]{label="a..."} end.',
      '- a\n\n  ::item{title="a..."}\n  ::',
    ];

    for (const input of testCases) {
      it(`should preserve props: ${input.substring(0, 60)}`, () => {
        expect(processMdcText(input, 'en-us', defaultConfig)).toEqual([]);
        const emptyList = { ...defaultConfig, componentProps: [] };
        expect(processMdcText(input, 'en-us', emptyList)).toEqual([]);
      });
    }
  });

  describe('Component props outside a prose block (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      '::note\n:icon{label="a..."}\n::':    '::note\n:icon{label="a…"}\n::',
      'a[^1]\n\n[^1]: :icon{label="b..."}': 'a[^1]\n\n[^1]: :icon{label="b…"}',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix props: ${input.substring(0, 60)}`, () => {
        const result = applyReplacements(input, processMdcText(input, 'en-us', propsConfig));
        expect(result).toBe(expected);
      });
    }
  });

  describe('Nested components (slot content SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Inner slot content processed; all :: delimiters preserved
      ':::outer\n::inner\nword...\n::\n:::': ':::outer\n::inner\nword…\n::\n:::',

      // Each level slot content independently processed
      ':::outer\nOuter text...\n::inner\nInner text...\n::\n:::':
        ':::outer\nOuter text…\n::inner\nInner text…\n::\n:::',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix nested slot content: ${input.substring(0, 60)}`, () => {
        const replacements = processMdcText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Code blocks inside components (should NOT change)', () => {
    const testCases: Record<string, string> = {
      // Fenced code block inside component is not touched
      '::card\n```js\nconst x = "value"\n```\n::': '::card\n```js\nconst x = "value"\n```\n::',

      // Inline code inside component slot is not touched
      '::card\nUse `npm install` to install...\n::': '::card\nUse `npm install` to install…\n::',

      // Code block and prose mixed: prose changes, code does not
      '::card\nInstall first...\n```sh\nnpm install\n```\n::':
        '::card\nInstall first…\n```sh\nnpm install\n```\n::',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve code inside component: ${input.substring(0, 60)}`, () => {
        const replacements = processMdcText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('YAML frontmatter in MDC files (should NOT change)', () => {
    const testCases: Record<string, string> = {
      // Frontmatter is preserved; component slot is processed
      '---\ntitle: "Test"\n---\n\n::card\nContent...\n::':
        '---\ntitle: "Test"\n---\n\n::card\nContent…\n::',

      // Frontmatter with ellipsis-like values is preserved
      '---\ntitle: "Getting Started..."\n---\n\n# Heading...':
        '---\ntitle: "Getting Started..."\n---\n\n# Heading…',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should preserve frontmatter: ${input.substring(0, 50)}`, () => {
        const replacements = processMdcText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Standard markdown elements alongside MDC (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Heading + component
      '# Heading...\n\n::card\nSlot content...\n::': '# Heading…\n\n::card\nSlot content…\n::',

      // Paragraph + component
      'Paragraph with "quotes".\n\n::note\nComponent "content"...\n::':
        'Paragraph with “quotes”.\n\n::note\nComponent “content”…\n::',

      // Blockquote + component
      '> A "quote"...\n\n::card\nContent...\n::': '> A “quote”…\n\n::card\nContent…\n::',

      // List + component
      '- item one...\n\n::card\nContent...\n::': '- item one…\n\n::card\nContent…\n::',

      // Inline component within a paragraph mixed with plain text
      'Text before... :badge[badge...] text after...': 'Text before… :badge[badge…] text after…',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix markdown and MDC: ${input.substring(0, 60)}`, () => {
        const replacements = processMdcText(input, 'en-us', defaultConfig);
        const result = applyReplacements(input, replacements);
        expect(result).toBe(expected);
      });
    }
  });

  describe('Bare URLs and email addresses (SHOULD change)', () => {
    const testCases: Record<string, string> = {
      // Spaces around the address are kept
      'Web www.typopo.org is "new"':         'Web www.typopo.org is “new”',
      'Web https://typopo.org is here.':     'Web https://typopo.org is here.',
      'Mail hi@typopo.org is here.':         'Mail hi@typopo.org is here.',
      'www.typopo.org www.example.com':      'www.typopo.org www.example.com',
      '# Web www.typopo.org is...':          '# Web www.typopo.org is…',
      '| web www.typopo.org here |\n| - |':  '| web www.typopo.org here |\n| - |',
      '**web www.typopo.org here**':         '**web www.typopo.org here**',
      '> web www.typopo.org\n> "here"':      '> web www.typopo.org\n> “here”',
      '::note\nweb www.typopo.org here\n::': '::note\nweb www.typopo.org here\n::',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should fix around an address: ${input.substring(0, 50)}`, () => {
        const result = applyReplacements(input, processMdcText(input, 'en-us', defaultConfig));
        expect(result).toBe(expected);
        expect(processMdcText(result, 'en-us', defaultConfig)).toEqual([]);
      });
    }
  });

  describe('A `>` in multiline prose (SHOULD change around it)', () => {
    const testCases: Record<string, string> = {
      // After an element on the first line, the `>` stays
      '**one** > two\nand "c"':     '**one** > two\nand “c”',
      '`one` > two\nand "c"':       '`one` > two\nand “c”',
      '[one](u) > two\nand "c"':    '[one](u) > two\nand “c”',
      'one :br > two\nand "c"':     'one :br > two\nand “c”',
      '- **one** > two\n  and "c"': '- **one** > two\n  and “c”',
      '> **one** > two\n> and "c"': '> **one** > two\n> and “c”',

      // A marker after an element on the previous line is still a marker
      '> **a**\n> "b"': '> **a**\n> “b”',
    };

    for (const [input, expected] of Object.entries(testCases)) {
      it(`should keep the \`>\`: ${input}`, () => {
        const result = applyReplacements(input, processMdcText(input, 'en-us', defaultConfig));
        expect(result).toBe(expected);
        expect(processMdcText(result, 'en-us', defaultConfig)).toEqual([]);
      });
    }
  });

  describe('Comprehensive MDC fixture test', () => {
    it('should correctly process a complete MDC document', () => {
      const fixturesPath = join(__dirname, '../../fixtures');
      const source = readFileSync(join(fixturesPath, 'mdc-source.mdc'), 'utf-8');
      const expected = readFileSync(join(fixturesPath, 'mdc-fixed.mdc'), 'utf-8');

      const replacements = processMdcText(source, 'en-us', propsConfig);
      const result = applyReplacements(source, replacements);

      expect(result).toBe(expected);
    });
  });
});
