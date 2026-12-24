import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkMdc from 'remark-mdc';
import remarkParse from 'remark-parse';
import { fixTypos, TypopoLocale } from 'typopo';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

import { MdastNode } from '../types/remark';
import { collectFrontmatterReplacements } from './frontmatter-processor';
import { collectMarkdownReplacements, PROCESSABLE_NODES } from './markdown-processor';
import type { TextReplacement, TypopoConfig } from './text-processor';

// A single-quoted value holds bound data such as :tags='["a"]'. It is matched so that nothing inside it is taken for a prop, but has no value group.
const PROP = /([^\s=]+)=(?:"([^"]*)"|'[^']*')/g;

/** Fix the listed props in the `{…}` block of an element token */
function fixPropsInBraces(
  text: string,
  language: TypopoLocale,
  typopoConfig: TypopoConfig
): string {
  const braceStart = text.indexOf('{');
  if (braceStart === -1) return text;

  const braceEnd = text.lastIndexOf('}');
  if (braceEnd <= braceStart) return text;

  const before = text.substring(0, braceStart + 1);
  const attrsText = text.substring(braceStart + 1, braceEnd);
  const after = text.substring(braceEnd);

  const fixedAttrs = attrsText.replace(PROP, (prop, name, value) =>
    value && typopoConfig.componentProps?.includes(name)
      ? `${name}="${fixTypos(value, language, typopoConfig)}"`
      : prop
  );

  return before + fixedAttrs + after;
}

/**
  Collect the replacements for the listed props in the text between `{` and `}`

  @param attrsOffset - where attrsText starts in the document
*/
function collectPropReplacements(
  attrsText: string,
  attrsOffset: number,
  language: TypopoLocale,
  typopoConfig: TypopoConfig
): TextReplacement[] {
  const replacements: TextReplacement[] = [];

  for (const match of attrsText.matchAll(PROP)) {
    const [, name, value] = match;
    if (!value || !typopoConfig.componentProps?.includes(name)) continue;

    const newText = fixTypos(value, language, typopoConfig);
    if (newText !== value) {
      const offset = attrsOffset + match.index + name.length + 2; // +2 skips ="
      replacements.push({ offset, length: value.length, newText });
    }
  }

  return replacements;
}

/**
  Tell whether an element token holds component props

  The three forms are `]{attrs}`, the end of `:badge[text]{attrs}`, `:name{attrs}`, a component without bracket content, and `::name{attrs}`, the opening line of a block component. Markdown's own element tokens match none of them.
*/
function isMdcPropToken(value: string): boolean {
  return (
    value.startsWith(']{') ||
    (/^:[\w-]/.test(value) && value.includes('{')) ||
    /^::+[\w-][^\n]*\{/.test(value)
  );
}

/**
  Collect the replacements for the listed props of a block component

  Only the opening line, from the node start to the first child, is read, so slot content and the closing `::` are never touched.
*/
function processContainerComponentProps(
  node: MdastNode,
  documentText: string,
  language: TypopoLocale,
  typopoConfig: TypopoConfig
): TextReplacement[] {
  const nodeStart = node.position!.start.offset;

  const firstChild = node.children?.[0];
  const openingLineEnd = firstChild?.position?.start.offset ?? node.position!.end.offset;
  const openingLine = documentText.substring(nodeStart, openingLineEnd);

  const braceStart = openingLine.indexOf('{');
  if (braceStart === -1) return [];

  const braceEnd = openingLine.lastIndexOf('}');
  if (braceEnd <= braceStart) return [];

  const attrsText = openingLine.substring(braceStart + 1, braceEnd);
  const attrsDocOffset = nodeStart + braceStart + 1;

  return collectPropReplacements(attrsText, attrsDocOffset, language, typopoConfig);
}

/**
  Collect the replacements for the listed props of an inline component
*/
function processStandaloneTextComponentProps(
  node: MdastNode,
  documentText: string,
  language: TypopoLocale,
  typopoConfig: TypopoConfig
): TextReplacement[] {
  const nodeStart = node.position!.start.offset;
  const nodeEnd = node.position!.end.offset;
  const nodeText = documentText.substring(nodeStart, nodeEnd);

  // The last { is the attrs block, even after bracket content
  const braceStart = nodeText.lastIndexOf('{');
  if (braceStart === -1) return [];

  const braceEnd = nodeText.lastIndexOf('}');
  if (braceEnd <= braceStart) return [];

  const attrsText = nodeText.substring(braceStart + 1, braceEnd);
  const attrsDocOffset = nodeStart + braceStart + 1;

  return collectPropReplacements(attrsText, attrsDocOffset, language, typopoConfig);
}

/**
  Collect the replacements that fix an MDC, MDX or Markdown document

  Context
  The editor and the CLI both enter here. Frontmatter values are collected by collectFrontmatterReplacements(). Component props are opt-in: only those listed in typopoConfig.componentProps are fixed, because a prop can hold data, such as a date or an ID, as well as prose.

  Algorithm
  [1] Fix the prose with collectMarkdownReplacements(). Props of a component inside a prose block (PROCESSABLE_NODES) are part of that block's replacement, so they are fixed there as element tokens: a replacement of their own would overlap it.
      `# :icon{label="a..."}`, `- a\n\n  ::note{title="b..."}`
  [2] Fix the props of the components that no prose block contains, such as a block component at the top level or an inline component alone in its slot.
*/
export function processMdcText(
  documentText: string,
  language: TypopoLocale,
  typopoConfig: TypopoConfig
): TextReplacement[] {
  try {
    // remark-mdc's previous() check calls markdownLineEndingOrSpace() which only accepts ASCII space (0x20), not non-breaking space (0xa0). A nbsp directly before ':name[' or ':name{' causes remark-mdc to misparse the textComponent. Replace such nbsp with a plain space for parsing. Both are single BMP code points, so all offsets are identical between the shadow document and the original — replacements apply directly.
    const parseDocument = documentText.replace(/ (:[\w-])/g, ' $1');

    const ast = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkFrontmatter, ['yaml', 'toml'])
      .use(remarkMdc)
      .parse(parseDocument);

    // [1]
    const processElementToken = (value: string): string =>
      isMdcPropToken(value) ? fixPropsInBraces(value, language, typopoConfig) : value;

    const replacements = collectMarkdownReplacements(
      ast,
      parseDocument,
      language,
      typopoConfig,
      processElementToken
    );

    // [2]
    const inProse = new Set<MdastNode>();
    visit(
      ast,
      (node: any) => PROCESSABLE_NODES.has(node.type),
      (block: any) => {
        visit(block, (node: any) => {
          inProse.add(node);
        });
      }
    );

    visit(ast, undefined, (node: MdastNode) => {
      if (!node.position || inProse.has(node)) return;

      if (node.type === 'containerComponent') {
        const propReps = processContainerComponentProps(
          node,
          parseDocument,
          language,
          typopoConfig
        );
        replacements.push(...propReps);
      } else if (node.type === 'textComponent') {
        const propReps = processStandaloneTextComponentProps(
          node,
          parseDocument,
          language,
          typopoConfig
        );
        replacements.push(...propReps);
      }
    });

    replacements.push(
      ...collectFrontmatterReplacements(ast, parseDocument, language, typopoConfig)
    );

    return replacements;
  } catch (error) {
    console.error('MDC processing failed:', error);
    throw error;
  }
}
