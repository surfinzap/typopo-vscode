import { fixTypos, TypopoLocale } from 'typopo';
import type * as vscode from 'vscode';

import { processMdcText } from './mdc-processor';

export interface TextReplacement {
  /** Zero-based offset where the replacement starts */
  offset:  number;
  /** Length of the original text being replaced */
  length:  number;
  newText: string;
}

export interface TypopoConfig {
  /** Passed to typopo, which removes empty lines */
  removeLines:      boolean;
  /** Frontmatter keys whose values are prose and get fixed (Markdown, MDX and MDC only); none by default */
  frontmatterKeys?: string[];
  /** Component props whose values are prose and get fixed (Markdown, MDX and MDC only); none by default */
  componentProps?:  string[];
}

/** Handles one kind of document. Processors are tried in order and the first match wins. */
export interface TextProcessor {
  shouldProcess(document: vscode.TextDocument): boolean;

  process(text: string, language: string, config: TypopoConfig): TextReplacement[];
}

/** Markdown, MDX and MDC: only prose, listed component props and listed frontmatter values are fixed */
export class MarkdownProcessor implements TextProcessor {
  shouldProcess(document: vscode.TextDocument): boolean {
    return (
      document.languageId === 'markdown' ||
      document.languageId === 'mdx' ||
      document.languageId === 'mdc'
    );
  }

  process(text: string, language: TypopoLocale, config: TypopoConfig): TextReplacement[] {
    return processMdcText(text, language, config);
  }
}

/** Fallback that passes the whole text to typopo. It matches every document, so it goes last. */
export class RawTextProcessor implements TextProcessor {
  shouldProcess(_document: vscode.TextDocument): boolean {
    return true;
  }

  process(text: string, language: TypopoLocale, config: TypopoConfig): TextReplacement[] {
    const fixedText = fixTypos(text, language, config);

    if (fixedText !== text) {
      return [
        {
          offset:  0,
          length:  text.length,
          newText: fixedText,
        },
      ];
    }

    return [];
  }
}

/**
  Apply replacements to the text they were collected from

  Assumptions and Limitations
  Replacements must not overlap. Nothing checks it, and overlapping ones garble the text.
*/
export function applyReplacements(originalText: string, replacements: TextReplacement[]): string {
  // From the end, so that earlier offsets stay valid
  const sorted = [...replacements].sort((a, b) => b.offset - a.offset);

  let result = originalText;
  for (const { offset, length, newText } of sorted) {
    result = result.substring(0, offset) + newText + result.substring(offset + length);
  }

  return result;
}
