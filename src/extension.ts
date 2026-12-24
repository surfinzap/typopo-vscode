import * as vscode from 'vscode';

import {
  MarkdownProcessor,
  RawTextProcessor,
  TextProcessor,
  TypopoConfig,
} from './processors/text-processor';
import { processAndApplySelections } from './selection-helper';

export function activate(context: vscode.ExtensionContext): void {
  // The first processor that matches wins
  const processors: TextProcessor[] = [
    new MarkdownProcessor(),
    new RawTextProcessor(), // Always matches, so it stays last
  ];

  context.subscriptions.push(
    vscode.commands.registerCommand('typopo-vscode.fixTypos', async function () {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        return;
      }

      const document = editor.document;

      const extensionConfig = vscode.workspace.getConfiguration('typopo');
      const language = extensionConfig.get<string>('language') || 'en-us';
      const config: TypopoConfig = {
        removeLines:     extensionConfig.get<boolean>('removeLines') || false,
        frontmatterKeys: extensionConfig.get<string[]>('frontmatterKeys') || [],
        componentProps:  extensionConfig.get<string[]>('componentProps') || [],
      };

      const processor = processors.find((p) => p.shouldProcess(document));

      if (!processor) {
        // Unreachable: RawTextProcessor always matches
        console.error('No processor found for document');
        return;
      }

      try {
        await processAndApplySelections(editor, document, processor, language, config);
      } catch (error) {
        console.error('Text processing failed:', error);
        vscode.window.showErrorMessage(`Typopo: Processing failed - ${error}`);
      }
    })
  );
}

export function deactivate(): void {}
