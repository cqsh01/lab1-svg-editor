# Lab 2 第一部分 · 开发与 AI 协作日志

[实验报告](README.md) · [插件运行说明](../vscode-extension/README.md) · [演示样例](../vscode-extension/examples/demo/example.svg)

每轮从可复现的现象开始记录。将 AI 的建议、本人作出的判断和实际运行结果分别写清楚。保留能复核结论的输入、命令、输出或截图，未验证的内容标明状态。

## 2026-12-07 · 插件初版

以下记录根据现有提交和实机验证材料整理。扩展版本为 `0.1.0`，提交编号采用独立后的 `feat/vscode-svg` 分支历史。

| 提交 | 主要工作 | 核对入口 |
| --- | --- | --- |
| `bd336d5` | 在 Explorer 中为 SVG 文件添加标记 | [文件标记提供器](../vscode-extension/src/SvgDecorationProvider.ts) |
| `3104105` | 从编辑器文本建树，生成带源码范围的大纲 | [解析器](../vscode-extension/src/SvgOutlineParser.ts) · [大纲提供器](../vscode-extension/src/SvgOutlineProvider.ts) |
| `40e683e` | 在扩展宿主中检查标记、大纲、未保存编辑与错误恢复 | [宿主测试](../vscode-extension/test/host/index.ts) |
| `f31216e` | 补充运行说明、实机截图和 Phase 1 复用评估 | [插件说明与实机记录](../vscode-extension/README.md) |

**一次设计取舍。** 初版讨论过直接复用 Phase 1 的 SVG 解码器。核对源码后发现，解码器会给缺少 id 的图形分配标识符，生成的图形对象也缺少源码范围。扩展改为从当前编辑文本提取原有标签、可选 id 和位置。示例第 5 行的文字元素在大纲中显示为 `text`，点击 `rect#start` 时定位到第 3 行第 6 列。[大纲定位截图](../vscode-extension/docs/images/svg-outline.png)

## 2026-12-13 · 清理仓库

扩展开发分支最初从 Phase 1 的 `final` 创建，根目录仍有旧 CLI 的源码、依赖、示例及测试入口，容易在错误的目录运行工程。

本次以 `f31216e` 为起点，移除旧 CLI 工程、专用工作流和旧文档。保留扩展工程、示例、测试和实机截图，将 Phase 1 复用评估中的代码链接固定到原始提交。启动、编译与测试均从 `vscode-extension/` 进行。

复测时从 Git 暂存区导出干净副本，在扩展目录执行 `npm ci --offline`、`npm test` 和 `npm run test:host`。3 项解析器测试、5 组宿主检查通过。文件标记用例直接调用提供器，大纲用例通过 VS Code 的符号查询命令运行。另核对了 27 处文档链接和图片引用。

**历史编号对照。** 分支历史独立后，清理前的 `3d8abd3` 对应 `f31216e`，清理提交 `d8da6de` 对应 `f617ae5`。后续迭代从 `f617ae5` 开始记录。

## 2026-12-13 · 通用 SVG 测试集构建与基线边界摸底

为检验 `0.1.0`（`f617ae5`）基线代码在玩具示例之外对真实世界通用 SVG 文件及常见导航/编辑操作的支持程度，在仓库根目录建立本地测试集文件夹 `svg-datasets/`，并在根 [`.gitignore`](../.gitignore) 中显式排除（**仅保留在本地供测试与演示，不上传至远程 Git 仓库**，避免第三方大体积样本进入版本历史）。

### 1. 下载纳入的四组外部测试集与基线实测结果

在本地直接调用编译产物 `vscode-extension/dist/src/SvgOutlineParser.js` 对落盘数据进行批量解析，并对每个生成节点校验四项源码区间不变量（`0 <= start < end <= length`、首尾定界符为 `<` 与 `>`、`[start + 1, start + 1 + tagName.length)` 精确匹配标签名、子节点区间包含于父节点区间内）：

| 本地子目录（均位于 `svg-datasets/`，不上传） | 数据来源与许可证 | 样本规模 | 基线 `0.1.0` 解析结果 | 累计解析节点 / 单文件最大节点 | 源码区间错误数 |
| --- | --- | --- | --- | --- | --- |
| `wikimedia-world-map/` | Wikimedia `BlankMap-World.svg`（CC0） | 1 个 `.svg`（1.05 MiB，3,272 行） | `1 / 1`（`100.00%`） | 2,793 / 2,793（含 2,528 个 `#id`） | `0` |
| `fluentui-emoji-color/` | Microsoft `fluentui-emoji` `Color/*.svg`（MIT） | 12 个 3D 彩色设计稿 | `12 / 12`（`100.00%`） | 3,375 / 871（`laptop_color.svg`） | `0` |
| `w3c-svg11-official/` | W3C SVG 1.1 (2nd Ed) 官方测试集 `Svg11.zip` | 606 个 `.svg`（另含 1 个 `.svgz`） | `602 / 606`（`99.34%`） | 34,751 / 1,481（`resources/ZCSB.svg`） | `0` |
| `svgo-test/` | `svg/svgo` 官方仓库 `test/`（MIT） | 13 个原始 `.svg` + 389 个 `.svg.txt` 夹具（另提取 `entities-illustrator.svg` 供实机点选） | 良构 `.svg` `9 / 9`（`100%`）；回归夹具 `388 / 389`（`99.74%`）；4 个残缺/膨胀炸弹样本安全返回 `[]` | 4,000+ / 299（`coa/testSvg/test.1.svg`） | `0` |

### 2. 摸底确认的支持范围与边界现象

- **通用图形与大文件支持**：基线不限制 SVG 标签种类，能够正常构建 `<path>`、`<defs>`、`<linearGradient>`、`<filter>`、`<clipPath>` 等复杂层级，且所有成功解析节点的源码定位偏移误差为 `0`。
- **异常与恶意输入安全性**：`svgo-test/svgo/invalid.svg` 等残缺输入及 `billion-laughs.svg`、`billion-laughs-flat.svg` 实体膨胀攻击样本均在毫秒级捕获异常并返回空数组 `[]`，不会阻塞或崩溃。
- **已识别的待关注边界**（供后续迭代与实机核验参考）：
  1. **内部 DTD 自定义实体引用**：单纯含 `<!DOCTYPE>` 声明的文件（W3C SVG 1.1 中 57/61 个）可正常解析，但正文或属性实际引用内部 `<!ENTITY>` 自定义实体的文件（W3C 中 `coords-viewattr-01/02/04` 与 `render-elems-03-t.svg` 共 4 个，以及 `svgo/entities.svg.txt` 对应的 Adobe Illustrator 16.0 导出稿）因 `saxes` 未注册自定义实体而返回空大纲 `[]`。
  2. **macOS 外置磁盘 `._*.svg` 元数据文件**：工程位于外置卷 `/Volumes/新加卷` 时，系统自动生成的 `._example.svg`、`._folder.svg` 等 4 KB 二进制 AppleDouble 文件在磁盘上属于 `.svg` 后缀普通文件；若工作区未配置 `files.exclude` 隐藏 `**/._*`，`SvgDecorationProvider` 会对其返回 `[]` 标记（已在 `svg-datasets/.vscode/settings.json` 中配置隐藏与默认文本编辑器关联）。
  3. **深层递归转换上限**：解析器采用显式栈，但 `SvgOutlineProvider.toSymbol` 当前为递归调用，在人为构造约 `1,890+` 层极端嵌套时会触发调用栈上限（常规真实数据集最大嵌套深度约 10 层）。

## 第一轮迭代 · macOS 外置盘的 SVG 文件误标

**修改日期**　2026-12-13。**基线**　`f617ae5`，插件 `0.1.0`。**验收结果**　2026-12-16 本人确认通过。

### 1. 发现的问题

在 exFAT 外置盘上，macOS 为示例文件和目录创建了 `._example.svg`、`._folder.svg` 两个 AppleDouble 元数据文件。原提供器给它们也返回了 `[]`。期望跳过这些文件，同时保留普通隐藏 SVG 和子目录内 SVG 的标记。

### 2. 问题复现

1. 在 macOS 的扩展目录中用 `file examples/demo/._example.svg examples/demo/._folder.svg` 核对类型。两个文件均为 AppleDouble，前四字节为 `00 05 16 07`。原目录 `folder.svg` 本身能正确排除。
2. 在[宿主测试](../vscode-extension/test/host/index.ts)中加入七个文件名对照，使用相同的合法 SVG 内容。先保留旧逻辑，在 VS Code 1.105.1 中运行 `npm run test:host`。
3. 新断言在 `._example.svg` 处失败，实际为 `'[]'`，期望为 `undefined`，进程退出码为 1。

本地 `svg-datasets/` 的工作区设置会隐藏 `**/._*`。复现时直接查询提供器，避免把界面隐藏效果误当成过滤成功。

### 3. 原因分析

基线 [SvgDecorationProvider.ts](../vscode-extension/src/SvgDecorationProvider.ts) 的 `provideFileDecoration`（原第 14–18 行）检查后缀和文件类型。元数据文件保留原名的 `.svg` 后缀，磁盘类型也确实是文件，两次检查都通过了。

### 4. 人工判断与 AI 协作

- **本人提出的要求**　根据实际使用经验选择前缀过滤，并要求 AI 调查正常文件被误过滤的可能，列出修改前后的代码和风险。
- **AI 提供的对照**　比较按前缀跳过、读取文件头和仅在工作区隐藏文件三种办法。用合法 SVG 生成 `._logo.svg` 反例，确认前缀无法单独证明文件身份。[Apple 的命名说明](https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPFileSystem/Articles/FilesAndFinder.html) · [AppleDouble 格式](https://www.rfc-editor.org/rfc/rfc1740.html)
- **确认的取舍**　仅检查 URI 最后一段文件名的开头，避免额外读取文件内容，接受合法 `._*.svg` 也会被跳过的代价。上层目录和文件名中间的 `._` 不触发过滤。

### 5. 实现与复测

在 `provideFileDecoration` 中提取最后一段文件名，遇到 `._` 前缀直接返回 `undefined`。其余条目继续检查后缀与文件类型。

| 检查方式 | 输入与观察结果 |
| --- | --- |
| 原问题与边界 | `._example.svg`、`._folder.svg`、`._logo.SVG` 无标记。`.hidden.svg`、`icon._backup.svg`、`._assets/icon.svg`、`ICON.SVG` 仍有标记。 |
| 仓库自动化测试 | `npm test` 通过 3 项解析器测试；`npm run test:host` 通过 5 组宿主检查，退出码为 0。七个新增断言属于其中的文件标记组。 |
| 四组本地测试集 | 以文件头作为独立对照。633 个 AppleDouble 文件从全部误标降至 0 个误标，另外 633 个以 `.svg` 结尾的文件均保持原标记。该统计衡量文件标记行为，不代表 XML 合法性。 |
| 合法文件反例 | 临时宿主中，合法 `._logo.svg` 的标记消失，文件内容保持一致，原生文档符号查询仍返回 `svg` 根节点。 |
| AI 实机复核 | 在 VS Code 临时开发宿主打开对照目录。两个 AppleDouble 文件副本与合法的 `._logo.svg` 均可见且无标记，`._assets/icon.svg` 和 `.hidden.svg` 仍有标记。[Explorer 实机截图](../vscode-extension/docs/images/svg-badge-appledouble.jpg) |
| 本人验收 | 2026-12-16 确认本轮验收通过。 |

### 6. 迭代结论

本轮修正覆盖了本机样本中的 AppleDouble 误标。所有平台都使用同一前缀约定，合法文件若同样以 `._` 开头，也会失去方括号标记。若将来需要支持这类文件名，可重新评估仅对候选文件检查文件头的方案。

对应提交为 `修复 macOS 外置盘 AppleDouble 文件的 SVG 误标`。

## 第二轮迭代 · 深层 SVG 大纲转换

**修改日期**　2026-12-16。**基线**　`0393650`。**验收结果**　自动化复测通过，2026-12-16 本人确认通过。

### 1. 问题与复现

这轮提出的问题是，同一棵 SVG 树，上游解析器用显式栈建树，下游大纲提供器却按嵌套层级递归。即使解析已经成功，转换仍可能耗尽调用栈。

在外层 `<svg>` 内重复嵌套 `<g>`，最深处放一个带 id 的矩形，再闭合分组并追加同级的 `<path/>`。在 Node.js 中，使用测试替身模拟 VS Code 的符号和位置对象，将已解析的树交给旧提供器。3,000 和 10,000 层分组都能解析到 `rect#deep`，却都在转换时抛出 `RangeError: Maximum call stack size exceeded`。

随后把 10,000 层用例放进[宿主测试](../vscode-extension/test/host/index.ts)。先保留旧代码，在 VS Code 1.105.1 中运行 `npm run test:host`。原有 5 组通过，新增用例失败，退出码为 1。堆栈中反复出现 `SvgOutlineProvider.toSymbol` 和 `Array.map`，对应基线提供器第 21 行。

### 2. 修改与取舍

[大纲提供器](../vscode-extension/src/SvgOutlineProvider.ts)按文档顺序做迭代式深度优先遍历。每层记录当前元素列表、输出符号列表、下一个兄弟的下标。进入子树时压栈，处理完后弹栈，继续处理原来的兄弟。单节点方法 `createSymbol` 只创建一个符号，保留原有的名称、类型、元素范围与标签名范围。

每个元素只访问一次。对高度为 `h` 的树，除输入、输出外，遍历额外保存至多 `O(h)` 层状态。这样不会因分组加深而增加 JavaScript 递归调用层数，显式栈和两棵树仍会占用内存。没有改动 XML 解析器、文件标记或注册入口。

### 3. 验证范围

在 `vscode-extension/` 中执行 `npm test` 和 `npm run test:host`，两条命令均以 0 退出。3 项解析器测试和 7 组宿主检查通过。新增用例在最深处分设 `rect#deep` 和 `text`，根节点另有后续兄弟 `path`，可检查进入和退出子树后的顺序。

| 调用入口 | 分组深度 | 结果 |
| --- | ---: | --- |
| 已注册的 `vscode.executeDocumentSymbolProvider` 命令 | 500 | 正确返回每层分组、内外两处兄弟与最深矩形的两个源码范围。 |
| 在真实宿主内直接调用 `provideDocumentSymbols` | 10,000 | 同样的结构与范围断言通过。此项仅覆盖插件生成符号树的过程。 |
| 临时工作区额外探测原生命令 | 100、500、1,000、2,000 | 每次都能读到最深的 `rect#deep`、标签名 `rect` 和根下的 `path`。 |
| 同一次额外探测 | 3,000、10,000，随后 5 | 前两次没有返回大纲，日志中的递归位于 VS Code 的 `extensionHostProcess.js`。随后查询 5 层文件恢复正常。 |

**验收时的决定**　这组探测只反映本机 VS Code 1.105.1 的表现，其他版本和环境的可用深度可能不同。本人确认保留完整符号树，不在插件中增加固定深度限制。极深文件可能因宿主内部递归而无法显示大纲，作为已知局限记录。

### 4. 本地样本回归

将 `0393650` 和本轮的提供器放入同一 Node.js 测试环境。使用同一解析器，位置替身保留 UTF-16 偏移，比较两版序列化后的符号树，包括名称、类型、子节点顺序、元素范围和选区范围。

四组共 1,021 份输入，包含 W3C 606 份、SVGO 13 份原始文件与 389 份夹具输入、Fluent UI 12 份和世界地图 1 份。夹具取首个 `@@@` 分隔行之前的内容，去掉可选的说明及 `===` 分隔行。排除重复提取的 Illustrator 样本和 `._` 元数据。

两版输出差异为 0 份，均生成 44,768 个节点。两版均有 9 份输入返回空数组，包含 5 份自定义实体样本和 4 份异常输入。此项验证新旧转换结果的一致性。
