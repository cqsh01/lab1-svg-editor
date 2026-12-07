import * as vscode from 'vscode';

export class SvgDecorationProvider implements vscode.FileDecorationProvider, vscode.Disposable {
  private readonly changes = new vscode.EventEmitter<vscode.Uri>();
  private readonly watcher = vscode.workspace.createFileSystemWatcher('**/*.[sS][vV][gG]', false, true, false);
  readonly onDidChangeFileDecorations = this.changes.event;

  constructor() {
    this.watcher.onDidCreate(uri => this.changes.fire(uri));
    this.watcher.onDidDelete(uri => this.changes.fire(uri));
  }

  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.toLowerCase().endsWith('.svg')) return undefined;
    try {
      const { type } = await vscode.workspace.fs.stat(uri);
      if (type & vscode.FileType.File) {
        return new vscode.FileDecoration('[]', 'SVG file');
      }
    } catch {
      // Explorer may still request a decoration while a file is being removed.
    }
    return undefined;
  }

  dispose(): void {
    this.watcher.dispose();
    this.changes.dispose();
  }
}
