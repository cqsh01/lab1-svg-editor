# VS Code 插件实践 · 分析与过程记录

## A.3 设计说明

VS Code 激活扩展时调用 [`activate`](../vscode-extension/src/extension.ts)，扩展注册两个提供器。宿主负责查询、显示和导航。

- **文件装饰**　[SvgDecorationProvider](../vscode-extension/src/SvgDecorationProvider.ts) 根据路径和文件类型返回标记。Explorer 持有文件行并组合显示效果，提供器没有包装同接口的文件行对象，这一点区别于经典 Decorator。
- **大纲适配**　[SvgOutlineProvider](../vscode-extension/src/SvgOutlineProvider.ts) 组合 [SvgOutlineParser](../vscode-extension/src/SvgOutlineParser.ts)，将当前文本中的嵌套元素和偏移转换为带行列范围的 `DocumentSymbol`，体现 Adapter 模式。
- **复用评估**　沿用 Phase 1 按子节点顺序递归遍历的思路。旧模型会为缺少 id 的图形分配标识符，解码结果也缺少源码范围，因此大纲单独保留原始标签、可选 id 和位置。

[完整分析、AI 协作与异常输入复测](../vscode-extension/README.md) · [文件标记](../vscode-extension/docs/images/svg-badge.png) · [大纲定位](../vscode-extension/docs/images/svg-outline.png)

## 2026-12-13 · 清理仓库

扩展开发分支最初从 Phase 1 的 `final` 创建，根目录仍有旧 CLI 的源码、依赖、示例及测试入口，容易在错误的目录运行工程。

本次以 `3d8abd3` 为起点，移除旧 CLI 工程、专用工作流和旧文档。保留扩展工程、示例、测试和实机截图，将 Phase 1 复用评估中的代码链接固定到原始提交。启动、编译与测试均从 `vscode-extension/` 进行。

复测时从 Git 暂存区导出干净副本，在扩展目录执行 `npm ci --offline`、`npm test` 和 `npm run test:host`。3 项解析器测试、5 组宿主检查通过。文件标记用例直接调用提供器，大纲用例通过 VS Code 的符号查询命令运行。另核对了 27 处文档链接和图片引用。
