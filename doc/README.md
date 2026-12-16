# Lab 2 第一部分 · VS Code 插件实践报告

[安装与启动](../vscode-extension/README.md) · [示例 SVG](../vscode-extension/examples/demo/example.svg) · [开发与 AI 协作日志](development-log.md)

本文以插件 `0.1.0`（`f617ae5`）为基线。运行结果来自该版本的验证记录。后续迭代的复现过程与审查依据保存在开发日志中。

## 1. 实验目标

在 VS Code 的资源管理器中识别 SVG 文件，在原生大纲中展示元素层级，并支持从大纲跳转到源码。通过这两项功能，分析宿主与扩展如何分工，以及 Phase 1 的解析、模型和遍历设计能否复用。

## 2. 功能实现与运行效果

### 2.1 A.1 SVG 文件标记

在[示例工作区](../vscode-extension/examples/demo/)中，只有文件 `example.svg` 旁显示 `[]`。普通文件 `notes.txt` 和目录 `folder.svg` 的标记位为空。标记由 Explorer 显示，磁盘上的文件名和内容保持原样。[文件标记截图](../vscode-extension/docs/images/svg-badge.png)

第一轮迭代增加了文件名前缀过滤。提供器跳过以 `._` 开头的文件，避免误标 macOS 的 AppleDouble 元数据。该规则也会跳过同前缀的合法 SVG。四组本地样本中，633 个 AppleDouble 文件的误标全部消除，其他 633 个同后缀文件的标记保持原样。[复现、取舍与复测](development-log.md#第一轮迭代--macos-外置盘的-svg-文件误标)

### 2.2 A.2 SVG 大纲与源码定位

展开 `svg → g#flow` 后，点击 `rect#start` 定位到示例第 3 行第 6 列。展开同级的 `g#labels`，其下没有 id 的文字元素显示为 `text`。[大纲定位截图](../vscode-extension/docs/images/svg-outline.png)

### 2.3 未保存编辑与异常输入

将矩形的 id 改为 `draft`，保存前就能看到 `rect#draft`。删去第 8 行闭合标签的最后一个 `>`，大纲暂时清空。撤销删除后，`rect#draft` 和 `text` 在同一窗口恢复。[实机操作记录](../vscode-extension/README.md#运行证据)

## 3. 架构设计

### 3.1 模块划分与职责

| 模块 | 职责 |
| --- | --- |
| [extension.ts](../vscode-extension/src/extension.ts) | 在扩展激活时创建并注册两个提供器，登记需要释放的资源。 |
| [SvgDecorationProvider](../vscode-extension/src/SvgDecorationProvider.ts) | 按路径和文件类型返回标记，在文件创建或删除后通知宿主刷新。 |
| [SvgOutlineParser](../vscode-extension/src/SvgOutlineParser.ts) | 读取 XML 事件，用栈建立元素树，保留标签、可选 id 和源码偏移。 |
| [SvgOutlineProvider](../vscode-extension/src/SvgOutlineProvider.ts) | 从当前编辑器文本生成带行列范围的嵌套文档符号。 |

### 3.2 PlantUML 架构图

待实现稳定后补充图源和导出图，标明宿主调用、提供器注册和解析器依赖关系。

### 3.3 依赖方向规则

入口模块负责组合两个提供器。两个提供器分别使用 VS Code 接口，彼此独立。大纲提供器依赖解析器，解析器只依赖 XML 解析库 `saxes`，因此可以直接用字符串做单元测试。

### 3.4 变化点与扩展性

文件筛选规则集中在文件装饰提供器中。XML 元素的提取与 VS Code 符号转换分开处理，方便分别验证树结构和导航位置。后续如调整模块边界，在本节说明触发变化的需求和方案取舍。

## 4. 设计模式与宿主调用机制（A.3）

### 4.1 文件装饰与 Decorator

经典 Decorator 与被包装对象使用相同接口，通常持有原对象并转发调用。这里由 Explorer 管理文件行，`SvgDecorationProvider` 实现宿主的查询接口，返回 `FileDecoration`。显示效果由宿主组合，提供器无需包装或转发文件行的操作。

### 4.2 大纲转换与 Adapter

`SvgOutlineProvider` 实现 `DocumentSymbolProvider`，内部持有 `SvgOutlineParser`。它把解析器输出的 UTF-16 偏移转换成行列范围，生成 VS Code 能使用的 `DocumentSymbol`。其中 `range` 覆盖整个元素，`selectionRange` 指向开始标签名。

### 4.3 插件注册与宿主调用

VS Code 调用 [`activate`](../vscode-extension/src/extension.ts) 后，扩展分别注册文件装饰提供器和文档符号提供器。Explorer 按 URI 查询标记，Outline 按当前文档请求符号。宿主负责绘制界面、响应点击和定位源码。

## 5. Phase 1 代码复用评估（A.3）

Phase 1 的 `SvgCodec` 会为缺少 id 的图形分配标识符，图形模型也缺少源码范围。扩展单独保留原始标签、可选 id 和位置，沿用按子节点顺序遍历的思路，将 CLI 的字符串输出改为嵌套符号对象。[解析、模型和遍历的逐项对照](../vscode-extension/README.md#phase-1-复用评估)

## 6. AI 协作与迭代过程摘要

初版通过无 id 的元素检查了复用旧解析器的影响，并用带 `.svg` 后缀的目录检验文件类型判断。清理仓库后，扩展在独立目录中完成安装和复测。各轮的问题原话、人工判断、AI 建议与复测证据见[开发日志](development-log.md)。

## 7. 质量保证与测试结果

下表记录 `0.1.0` 的验证结果。命令在 `vscode-extension/` 目录执行。

| 检查方式 | 已记录结果 | 验证范围 |
| --- | --- | --- |
| [解析器测试](../vscode-extension/test/parseOutline.test.ts) · `npm test` | 3 项通过 | 元素层级、无 id 节点、源码偏移、残缺 XML 和后续恢复。 |
| [宿主测试](../vscode-extension/test/host/index.ts) · `npm run test:host` | 5 组通过 | 直接调用文件装饰提供器，通过宿主命令查询大纲，检查未保存编辑、错误恢复及文件类型。 |
| VS Code 1.105.1 实机演示 | 见第 2 节 | F5 启动、Explorer 实际标记、点击定位和编辑后的界面变化。 |
| 本地通用 SVG 测试集（`svg-datasets/`，`.gitignore` 已排除不上传） | W3C SVG 1.1 `602/606`、`svgo` 夹具 `388/389`、Wikimedia 世界地图 `1/1`、Fluent UI 彩色稿 `12/12`，节点区间误差 `0` | 覆盖千节点大图、复杂渐变滤镜树、残缺输入与 `billion-laughs` 实体膨胀防御；数据来源与边界明细见[开发日志](development-log.md#2026-12-13--通用-svg-测试集构建与基线边界摸底)。 |

## 8. 架构一致性自查

### 8.1 模块划分

基线的 `src/` 包含第 3.1 节列出的四个文件。收尾时对照最终目录和架构图，记录新增、合并或改名的模块及原因。

### 8.2 依赖方向

基线源码中，`SvgOutlineProvider` 导入 `SvgOutlineParser`，解析器的唯一外部导入是 `saxes`。收尾时按第 3.3 节逐项复核实际导入，记录偏差及处理结果。

## 9. 已知局限与改进方向

基线宿主测试通过单独创建的文件装饰提供器检查返回值。Explorer 是否实际取得注册的标记，还需结合第 2.1 节的界面证据判断。此外，通过本地通用 SVG 测试集摸底还确认了三处基线边界：引用内部 DTD `<!ENTITY>` 自定义实体的旧版 Illustrator / W3C 少量样本会清空大纲返回 `[]`；macOS 外置卷自动生成的 `._*.svg` 二进制元数据文件在未隐藏时会被识别为 `.svg` 普通文件；`SvgOutlineProvider.toSymbol` 仍使用递归转换。后续按复现和验收结果补充处理情况及剩余影响。
