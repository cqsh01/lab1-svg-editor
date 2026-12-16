# Lab 2 第一部分 · VS Code SVG 扩展

在 VS Code 资源管理器中给 SVG 文件添加 `[]` 标记，在原生大纲中按层级浏览 SVG 元素。点击节点可定位源码，编辑未保存的文本时大纲也会更新。

[扩展工程](vscode-extension/) · [安装、运行与测试](vscode-extension/README.md) · [一分钟演示](doc/README.md#24-一分钟演示) · [异常与恢复截图](doc/README.md#23-未保存编辑与异常输入) · [实验报告](doc/README.md)

## 启动示例

使用桌面版 VS Code 1.90 或更高版本和 Node.js 22。在此分支根目录运行以下命令。

```sh
cd vscode-extension
npm ci
npm run compile
```

在 VS Code 中打开 `vscode-extension/` 文件夹，按 F5 启动扩展开发宿主。新窗口会自动打开[示例工作区](vscode-extension/examples/demo/)。

- **A.1 文件标记**　对比 `example.svg`、`notes.txt` 和目录 `folder.svg`，只有第一个条目显示 `[]`。[查看截图](vscode-extension/docs/images/svg-badge.png)
- **A.2 SVG 大纲**　打开 `example.svg`，在大纲中点击 `rect#start`，光标应定位到第 3 行第 6 列。临时删去末尾的 `>` 后大纲清空，撤销后恢复。[查看截图](vscode-extension/docs/images/svg-outline.png)
- **A.3 分析与提交**　[实验说明](doc/README.md)包含注册与调用过程、设计模式、复用评估及验证记录。

在 `vscode-extension/` 中执行 `npm test` 运行解析器测试，执行 `npm run test:host` 运行 VS Code 宿主测试。

本地通用 SVG 扩展测试集存放在 `svg-datasets/` 目录中（已在 `.gitignore` 中排除，仅用于本地测试与演示，不会上传至远程仓库），数据来源与基线核验结果记录在[开发与 AI 协作日志](doc/development-log.md)中。
