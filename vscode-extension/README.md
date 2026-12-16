# SVG Explorer & Outline · VS Code 插件实践

在 Explorer 查看 SVG 文件标记，在原生 Outline 展开 SVG 元素并点击跳转到源码。示例工作区包含 `example.svg`、普通文件 `notes.txt` 和一个特意命名为 `folder.svg` 的目录。

**文件名规则。** 为过滤 macOS 的 AppleDouble 元数据文件，扩展在所有平台跳过文件名以 `._` 开头的条目。即使 `._logo.svg` 的内容是合法 SVG，它也没有 `[]` 标记。该规则只影响文件标记，`.hidden.svg` 和 `._assets/icon.svg` 中的正常 SVG 仍会显示标记。

## 运行示例

1. 安装桌面版 VS Code 1.90 或更高版本和 Node.js 22。在仓库根目录执行以下命令。

   ```sh
   cd vscode-extension
   npm ci
   npm run compile
   ```

2. 在 VS Code 中用“文件 → 打开文件夹”打开 **`vscode-extension` 本身**。按 F5，选择“运行 SVG 扩展”。打开的扩展开发宿主会自动载入 `examples/demo`。
3. 查看 Explorer 中的 `example.svg`。右侧有 `[]`，旁边的 `notes.txt` 和 `folder.svg` 的标记位为空。若本机隐藏了全部文件标记，可在设置中开启 `explorer.decorations.badges`。
4. 打开 `example.svg`。示例工作区已为 `*.svg` 选择内置文本编辑器，这项设置只在该示例中生效。在其他工作区若 SVG 被关联到图片预览，可用“重新打开编辑器的方式… → 配置默认编辑器 → 文本编辑器”。展开侧栏的“大纲 / Outline”，点击 `svg → g#flow → rect#start`，编辑器跳到第 3 行。展开 `g#labels`，其下的无 id 元素显示为 `text`。
5. 保持未保存，将第 3 行的 `id="start"` 改为 `id="draft"`。大纲显示 `rect#draft` 后，删去第 8 行 `</svg>` 的右尖括号，再撤销删除。可按[一分钟演示](../doc/README.md#24-一分钟演示)逐步核对。

## 运行证据

**文件标记。** 同一目录中的 SVG 文件、普通文件和带 `.svg` 后缀的目录可直接对照。

![扩展开发宿主中的文件列表，只有 example.svg 带方括号标记](docs/images/svg-badge.png)

**前缀过滤复测。** 在临时配置中仅加载开发中的扩展，Explorer 同时列出 `._example.svg`、`._folder.svg` 和内容合法的 `._logo.svg`。三者都没有标记，`._assets/icon.svg` 与 `.hidden.svg` 保留标记。[查看对照截图](docs/images/svg-badge-appledouble.jpg)

**大纲定位。** 示例将具名矩形放在第 3 行，另一层分组包含无 id 的文本元素。

![在 VS Code 原生大纲中点击 rect#start，编辑器定位到示例第 3 行](docs/images/svg-outline.png)

**未保存编辑与异常输入。** 以下截图来自同一开发宿主窗口。可并排查看[异常与恢复对照](../doc/README.md#23-未保存编辑与异常输入)。

| 编辑器操作 | 实际看到的大纲 |
| --- | --- |
| 将第 3 行 id 从 `start` 改为 `draft`，不保存 | [大纲更新为 `rect#draft`](docs/images/svg-outline-draft.png)，文件标签出现未保存圆点。 |
| 删除第 8 行闭合标签 `</svg>` 的右尖括号 | [大纲清空](docs/images/svg-outline-incomplete.png)，提示 `No symbols found`。 |
| 撤销删除 | [大纲恢复](docs/images/svg-outline-recovered.png)，`rect#draft` 和无 id 的 `text` 重新出现。 |
| 再撤销一次，还原 id | 大纲显示 `rect#start`，未保存圆点消失。 |

## 注册、调用与设计模式

扩展入口 `activate(context)` 创建两个提供器。VS Code 拥有文件列表、编辑器、Outline 视图和点击导航，扩展提供标记、符号层级和位置。注册返回的句柄交给 `context.subscriptions` 管理。[扩展入口](src/extension.ts)

| 宿主何时调用 | 插件返回什么 | 如何影响界面 |
| --- | --- | --- |
| Explorer 需要某个 URI 的文件装饰时，调用注册的 `FileDecorationProvider` | `SvgDecorationProvider` 检查最后一段文件名的前缀和后缀，再通过 `workspace.fs.stat` 确认类型。符合条件的文件返回带 `[]` 的 `FileDecoration`，其他情况返回 `undefined` | VS Code 把标记附加到该行。文件系统监听器在创建或删除时通知宿主重新查询。整个过程只读文件元信息。 |
| VS Code 为匹配 SVG 文件名的文本请求符号时，调用注册的 `DocumentSymbolProvider` | `SvgOutlineProvider` 读取 `TextDocument.getText()`。解析器保留开始和结束偏移、原文中的标签名及可选 id，提供器据此生成嵌套的 `DocumentSymbol` | `children` 决定层级，`range` 覆盖整个元素，`selectionRange` 覆盖开始标签名，供宿主导航。XML 暂时不完整时返回空数组；下一次请求重新解析当前文本。 |

**Decorator。** 这里的“装饰”体现为给已有文件行附加显示信息。经典 Decorator 通常与被包装的组件实现同一接口，持有组件并转发调用。本扩展实现的是宿主定义的提供器接口，持有变更通知器和监听器；文件行对象一直由 Explorer 管理，组合标记与行也发生在宿主。检查代码时可以沿着“注册提供器 → 查询 URI → 返回标记”这条调用链看出差别。[文件标记提供器](src/SvgDecorationProvider.ts)

**Adapter。** 大纲的目标接口是 VS Code 的 `DocumentSymbolProvider`，已有服务是 `SvgOutlineParser`。提供器组合解析器，把解析器返回的 UTF-16 偏移通过 `document.positionAt` 转为 `Position` 和 `Range`，再将元素及其子节点转换为宿主认识的符号。文件装饰提供器也将文件系统的类型信息映射为 Explorer 的显示约定；`FileDecoration` 是这次查询的结果对象。[大纲提供器](src/SvgOutlineProvider.ts) · [解析器](src/SvgOutlineParser.ts)

## Phase 1 复用评估

以下链接指向 Phase 1 的 `final` 快照（`3144686`），便于核对解析、模型和遍历代码。扩展的运行依赖和测试都在本目录中。

| Phase 1 模块 | 本次取舍与依据 |
| --- | --- |
| [SvgCodec](https://github.com/cqsh01/fudan-lab1-svg-editor/blob/3144686ef0498553854de0e76d2e3926b436ba1b/src/infrastructure/SvgCodec.ts) | CLI 读入无 id 图形会生成 `rect1` 等 id，且解码后的图形对象缺少源码范围。Outline 要展示原文并点击定位，所以从当前编辑缓冲区解析 XML，保留真实偏移。 |
| [Shape](https://github.com/cqsh01/fudan-lab1-svg-editor/blob/3144686ef0498553854de0e76d2e3926b436ba1b/src/domain/Shape.ts) 和 [Group](https://github.com/cqsh01/fudan-lab1-svg-editor/blob/3144686ef0498553854de0e76d2e3926b436ba1b/src/domain/Group.ts) | CLI 模型封装可编辑图形、样式和标识符。大纲只需读取层级，还要接受 CLI 图形集合之外的元素，例如 `path`。保留子节点按文档顺序组织的设计，扩展的节点只记录生成符号所需的信息。 |
| [DocumentFormatter](https://github.com/cqsh01/fudan-lab1-svg-editor/blob/3144686ef0498553854de0e76d2e3926b436ba1b/src/application/DocumentFormatter.ts) | 沿用按 `children` 顺序深度优先访问的思路。CLI 输出带缩进线条的字符串。大纲提供器用显式栈保留遍历进度，为每个元素生成带范围的嵌套符号。 |

## 验证与 AI 协作记录

**原生行为观察。** 实现前在 VS Code 1.105.1 的临时配置中打开 Markdown，Outline 展示三级标题；点击最深的 `Sample` 后状态栏显示第 7 行第 1 列。再用干净配置打开示例 SVG，编辑器将它识别为 XML，Outline 提示找不到符号，Explorer 三个条目都没有方括号标记。这两项作为启用扩展前的对照。

| 检查和修正 | 复核方式 |
| --- | --- |
| 讨论过直接复用 Phase 1 的 SVG 解码。读源码发现解码会自动补 id，并丢失跳转需要的源码范围，最终改为从当前缓冲区建树。 | 用无 id 的 `text`、未保存的 id 修改，以及包含换行和 emoji 的文本检查名称和位置。 |
| 仅凭文件名后缀无法区分文件与同名目录。标记实现增加文件类型判断，示例加入 `folder.svg` 目录。 | 在 Explorer 同屏对照，并在真实扩展宿主内创建临时文件和目录，检查标记返回值与文件内容。 |
| 初版纯测试直接访问数组第一项，在开启 `noUncheckedIndexedAccess` 时编译失败。补上存在性断言后，测试同时检查节点是否存在和其实际内容。 | 执行严格 TypeScript 编译，再运行解析器用例。 |

实机还发现，将 SVG 临时切换成文本编辑器后，点击大纲有时会重新打开默认图片预览。将文本编辑器设为示例工作区的 SVG 默认编辑器后，再次点击 `rect#start`，光标停在第 3 行第 6 列。[示例工作区配置](examples/demo/.vscode/settings.json)

在本目录运行以下命令。宿主测试首次运行时默认下载 VS Code 1.105.1，并使用临时工作区和配置。已有同版本桌面应用时，可设置 `VSCODE_EXECUTABLE_PATH` 为可执行文件路径后复用本机安装。

```sh
npm test
npm run test:host
```

纯测试覆盖嵌套、缺失 id、注释、CDATA、CRLF、多行标签、UTF-16 源码范围及错误恢复。宿主测试通过原生符号查询命令读取结果，并对比未保存缓冲区与磁盘文件。Explorer 中的实际标记和点击定位行为见上方截图。[解析器测试](test/parseOutline.test.ts) · [宿主测试](test/host/index.ts)

在 macOS arm64 和 VS Code 1.105.1 上通过了 3 项解析器测试、7 组宿主检查。原生命令查询 500 层分组，验证注册到宿主后的结果。另在扩展宿主内直接向提供器请求 10,000 层分组，验证迭代转换、兄弟顺序和最深矩形的源码范围。极深的树仍可能超过 VS Code 自身的处理能力，详见[模块依赖图](../doc/architecture.svg)和[验证边界](../doc/README.md#9-已知局限与改进方向)。

## 本地安装包

如需在日常使用的 VS Code 中运行，可用“扩展 → … → 从 VSIX 安装…”选择 `lab-svg-tools-0.1.0.vsix`，再打开示例文件夹。从本目录重新生成安装包的命令如下。

```sh
npm ci
npx --yes --package=@vscode/vsce@3.6.2 -- vsce package --no-rewrite-relative-links --allow-missing-repository --skip-license
```
