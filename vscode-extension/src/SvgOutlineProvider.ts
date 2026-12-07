import * as vscode from 'vscode';
import { SvgOutlineParser, type OutlineElement } from './SvgOutlineParser';

/** Adapts source offsets and element nesting to VS Code's native Outline. */
export class SvgOutlineProvider implements vscode.DocumentSymbolProvider {
  constructor(private readonly parser = new SvgOutlineParser()) {}

  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    return this.parser.parse(document.getText()).map(root => this.toSymbol(document, root));
  }

  private toSymbol(document: vscode.TextDocument, element: OutlineElement): vscode.DocumentSymbol {
    const nameStart = element.start + 1;
    const symbol = new vscode.DocumentSymbol(
      element.label,
      '',
      element.children.length ? vscode.SymbolKind.Object : vscode.SymbolKind.Field,
      new vscode.Range(document.positionAt(element.start), document.positionAt(element.end)),
      new vscode.Range(document.positionAt(nameStart), document.positionAt(nameStart + element.tagName.length)),
    );
    symbol.children = element.children.map(child => this.toSymbol(document, child));
    return symbol;
  }
}
