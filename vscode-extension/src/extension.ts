import * as vscode from 'vscode';
import { SvgDecorationProvider } from './SvgDecorationProvider';

export function activate(context: vscode.ExtensionContext): void {
  const badges = new SvgDecorationProvider();
  context.subscriptions.push(badges, vscode.window.registerFileDecorationProvider(badges));
}
