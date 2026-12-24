import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { fixTypos, TypopoLocale } from 'typopo';
import { unified } from 'unified';
import { SKIP, visit } from 'unist-util-visit';

import { MdastNode } from '../types/remark';
import { collectFrontmatterReplacements } from './frontmatter-processor';
import type { TextReplacement, TypopoConfig } from './text-processor';

export const PROCESSABLE_NODES = new Set([
  'paragraph',
  'heading',
  'blockquote',
  'listItem',
  'table',
  'tableRow',
  'tableCell',
]);

const SKIP_NODES = new Set(['code', 'inlineCode', 'html', 'yaml', 'toml']);

/** A text token goes to typopo; an element token (Markdown syntax, code, HTML) passes through */
interface Token {
  type:  'text' | 'element';
  value: string;
}

/**
  Split a text node on its line breaks, so that typopo never sees them or the blockquote markers

  Context
  A blockquote continuation marker is inside a text node's position but not in its value, so the source slice still holds it. It becomes an element token together with the line break. A marker only ever follows a line break: a `>` that starts the text is prose, such as the one after inline formatting.

  Example
  `a\n  > b` → text `a`, element `\n  > `, text `b`

  Assumptions and Limitations
  A leading `>` after a line break counts as a marker even outside a blockquote, on a line indented by four or more spaces. It stays in the output, but typopo sees the text on each side of it separately.
*/
function splitTextWithBlockquoteMarkers(text: string): Token[] {
  if (!text.includes('\n')) {
    return [{ type: 'text', value: text }];
  }

  const lines = text.split('\n');
  const tokens: Token[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const markerMatch = i > 0 ? line.match(/^([\s]*>[\s]*)/) : null;

    if (i > 0) {
      if (markerMatch) {
        tokens.push({ type: 'element', value: '\n' + markerMatch[1] });
      } else {
        tokens.push({ type: 'element', value: '\n' });
      }
    }

    const textContent = markerMatch ? line.substring(markerMatch[1].length) : line;
    if (textContent.length > 0 || i === 0) {
      // The first line gets a token even when empty
      tokens.push({ type: 'text', value: textContent });
    }
  }

  return tokens;
}

/**
  Join adjacent text tokens, so that typopo sees them as one sentence

  Context
  A bare URL or email address is a link node without Markdown syntax around it. Its text would otherwise split the sentence, and typopo trims the spaces at the ends of each piece.

  Example
  `na www.tota.sk a` → one text token, not three
*/
function mergeTextTokens(tokens: Token[]): Token[] {
  const merged: Token[] = [];

  for (const token of tokens) {
    const last = merged[merged.length - 1];
    if (token.type === 'text' && last?.type === 'text') {
      last.value += token.value;
    } else {
      merged.push({ ...token });
    }
  }

  return merged;
}

/**
  Split the source of an AST node into text and element tokens, recursing into its children

  Context
  The tokens joined give back the node's source: whatever lies between children is Markdown syntax and becomes an element token. Image alt text is the exception, fixed here because it is not a child node.
*/
export function tokenizeParentText(
  node: MdastNode,
  documentText: string,
  language: TypopoLocale,
  typopoConfig: TypopoConfig
): Token[] {
  const tokens: Token[] = [];
  const startOffset = node.position!.start.offset;
  const endOffset = node.position!.end.offset;

  const children: MdastNode[] = node.children || [];
  let lastPos = startOffset;

  for (const child of children) {
    if (!child.position) continue;

    const childStart = child.position.start.offset;
    const childEnd = child.position.end.offset;

    if (childStart > lastPos) {
      const gap = documentText.substring(lastPos, childStart);
      if (gap.length > 0) {
        tokens.push({ type: 'element', value: gap });
      }
    }

    if (child.type === 'text' && child.value) {
      const textContent = documentText.substring(childStart, childEnd);
      const splitTokens = splitTextWithBlockquoteMarkers(textContent);
      tokens.push(...splitTokens);
    } else if (SKIP_NODES.has(child.type)) {
      const elementText = documentText.substring(childStart, childEnd);
      tokens.push({ type: 'element', value: elementText });
    } else if (child.type === 'image') {
      const elementText = documentText.substring(childStart, childEnd);

      const altStartIndex = elementText.indexOf('![') + 2;
      const altEndIndex = elementText.indexOf('](');

      if (altStartIndex > 1 && altEndIndex > altStartIndex) {
        const originalAlt = elementText.substring(altStartIndex, altEndIndex);
        const processedAlt = fixTypos(originalAlt, language, typopoConfig);

        if (originalAlt !== processedAlt) {
          const before = elementText.substring(0, altStartIndex);
          const after = elementText.substring(altEndIndex);
          tokens.push({ type: 'element', value: before + processedAlt + after });
        } else {
          tokens.push({ type: 'element', value: elementText });
        }
      } else {
        tokens.push({ type: 'element', value: elementText });
      }
    } else if (child.children) {
      const childTokens = tokenizeParentText(child, documentText, language, typopoConfig);
      tokens.push(...childTokens);
    }

    lastPos = childEnd;
  }

  if (lastPos < endOffset) {
    const gap = documentText.substring(lastPos, endOffset);
    if (gap.length > 0) {
      tokens.push({ type: 'element', value: gap });
    }
  }

  return mergeTextTokens(tokens);
}

/**
  Collect the replacements that fix the prose of a parsed Markdown document

  Context
  Each changed block node (PROCESSABLE_NODES) yields one replacement covering all of it, and its descendants are not visited again.

  @param documentText - the text the AST was parsed from; offsets point into it
  @param processElementToken - transforms element tokens; processMdcText() fixes component props with it
*/
export function collectMarkdownReplacements(
  ast: any,
  documentText: string,
  language: TypopoLocale,
  typopoConfig: TypopoConfig,
  processElementToken?: (value: string) => string
): TextReplacement[] {
  const replacements: TextReplacement[] = [];

  visit(ast, undefined, (node: MdastNode) => {
    if (!node.position) return;
    if (SKIP_NODES.has(node.type)) return SKIP;

    if (PROCESSABLE_NODES.has(node.type)) {
      const startOffset = node.position.start.offset;
      const endOffset = node.position.end.offset;
      const originalText = documentText.substring(startOffset, endOffset);

      const tokens = tokenizeParentText(node, documentText, language, typopoConfig);

      const processedTokens = tokens.map((token, index) => {
        if (token.type === 'text') {
          const hasElementBefore = index > 0 && tokens[index - 1].type === 'element';
          const hasElementAfter = index < tokens.length - 1 && tokens[index + 1].type === 'element';

          const leadingMatch = token.value.match(/^(\s+)/);
          const trailingMatch = token.value.match(/(\s+)$/);
          const leading = leadingMatch ? leadingMatch[1] : '';
          const trailing = trailingMatch ? trailingMatch[1] : '';

          let processed;

          // typopo needs a word on both sides of a space to apply nbsp and dash rules, so dummy words stand in for the neighboring content
          const dummyPrefix = 'x\uF8FFy'; // Short, so that typopo treats it as one for nbsp
          const dummySuffix = 'wo\uF8FFrd';

          const isSimpleMarkdownDelimiter = (elementValue: string): boolean => {
            return /^(\*{1,3}|_{1,3}|~{2})$/.test(elementValue);
          };

          const getPrecedingWord = (): string => {
            for (let i = index - 1; i >= 0; i--) {
              if (tokens[i].type === 'text') {
                const match = tokens[i].value.match(/(\S+)\s*$/);
                if (match) return match[1];
              } else if (!isSimpleMarkdownDelimiter(tokens[i].value)) {
                break; // Inline code and HTML end the search
              }
            }
            return dummyPrefix;
          };

          const shouldAddPrefixContext =
            hasElementBefore &&
            /^\s/.test(token.value) &&
            isSimpleMarkdownDelimiter(tokens[index - 1].value);

          const shouldAddSuffixContext = hasElementAfter && /\s$/.test(token.value);

          let prefixContextAdded = false;
          let suffixContextAdded = false;

          if (shouldAddPrefixContext && shouldAddSuffixContext) {
            // Text surrounded by delimiters: "*bold* - *italic*"
            const precedingWord = getPrecedingWord();
            const withContext = precedingWord + token.value + dummySuffix;
            const processedWithContext = fixTypos(withContext, language, typopoConfig);
            processed = processedWithContext.substring(
              precedingWord.length,
              processedWithContext.length - dummySuffix.length
            );
            prefixContextAdded = true;
            suffixContextAdded = true;
          } else if (shouldAddPrefixContext) {
            // Text follows delimiter: "*a* code" or "**something** - removed"
            const precedingWord = getPrecedingWord();
            const withContext = precedingWord + token.value;
            const processedWithContext = fixTypos(withContext, language, typopoConfig);
            processed = processedWithContext.substring(precedingWord.length);
            prefixContextAdded = true;
          } else if (shouldAddSuffixContext) {
            // Text precedes element: "a *code*"
            const withContext = token.value + dummySuffix;
            const processedWithContext = fixTypos(withContext, language, typopoConfig);
            processed = processedWithContext.substring(
              0,
              processedWithContext.length - dummySuffix.length
            );
            suffixContextAdded = true;
          } else {
            processed = fixTypos(token.value, language, typopoConfig);
          }

          // Put back the outer whitespace only where no context was added: with context, typopo changes it on purpose
          const processedLeadingMatch = processed.match(/^(\s+)/);
          const processedTrailingMatch = processed.match(/(\s+)$/);

          if (!prefixContextAdded && hasElementBefore && leading && !processedLeadingMatch) {
            processed = leading + processed;
          }
          if (!suffixContextAdded && hasElementAfter && trailing && !processedTrailingMatch) {
            processed = processed + trailing;
          }

          return processed;
        }

        const elementValue = token.value;
        return processElementToken ? processElementToken(elementValue) : elementValue;
      });

      const fixedText = processedTokens.join('');

      if (originalText !== fixedText) {
        replacements.push({
          offset:  startOffset,
          length:  originalText.length,
          newText: fixedText,
        });
      }

      return SKIP;
    }
  });

  return replacements;
}

/**
  Collect the replacements for a Markdown document parsed without remark-mdc

  Context
  Only the unit tests call this. The editor and the CLI go through processMdcText().
*/
export function processMarkdownText(
  documentText: string,
  language: TypopoLocale,
  typopoConfig: TypopoConfig
): TextReplacement[] {
  try {
    const ast = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkFrontmatter, ['yaml', 'toml'])
      .parse(documentText);

    return [
      ...collectMarkdownReplacements(ast, documentText, language, typopoConfig),
      ...collectFrontmatterReplacements(ast, documentText, language, typopoConfig),
    ];
  } catch (error) {
    console.error('Markdown processing failed:', error);
    throw error;
  }
}
