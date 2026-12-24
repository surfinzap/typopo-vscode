import * as vscode from 'vscode';

import { applyReplacements, TextProcessor, TypopoConfig } from './processors/text-processor';

/**
  Fix every selection in the editor in one edit

  Context
  Each selection is processed as a text of its own, so replacement offsets count from its start. An empty selection stands for the current line.
*/
export function processAndApplySelections(
  editor: vscode.TextEditor,
  document: vscode.TextDocument,
  processor: TextProcessor,
  language: string,
  config: TypopoConfig
): Thenable<boolean> {
  return editor.edit((editBuilder) => {
    editor.selections.forEach((selection) => {
      let effectiveSelection = selection;
      if (selection.isEmpty) {
        const lineRange = document.lineAt(selection.active).range;
        effectiveSelection = new vscode.Selection(lineRange.start, lineRange.end);
      }

      const selectionText = document.getText(effectiveSelection);

      const replacements = processor.process(selectionText, language, config);

      const fixedText = applyReplacements(selectionText, replacements);

      editBuilder.replace(effectiveSelection, fixedText);
    });
  });
}
