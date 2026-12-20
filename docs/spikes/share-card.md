# 分享卡片：画成图片、剪贴板、写进日记

2026-12-20 实测，Windows，OrcaNote 1.106.0（Electron 42.7.0，Chrome 148），`devicePixelRatio` 为 1。脚本在 `.scratch/spikes/share-card.js` 和 `share-journal-image.js`，不纳入版本管理。用于分享（GLOSSARY: 分享、分享卡片）和 ADR 0032。

## 结论

- **S1 foreignObject 能画成 PNG**：一段 HTML 放进 SVG 的 `foreignObject`，用 `data:image/svg+xml` 交给 `Image`，`decode()` 成功；`drawImage` 到 canvas 后 `toBlob` 正常，画布没有被污染。540 × 251 的卡片按 2 倍导出，耗时 58 ms，PNG 约 71 KB。
- **S2 canvas 2D 手绘的效果相同**：用 `fillText`、`roundRect` 画同样的卡片，耗时 11 ms，PNG 约 71 KB。两张图肉眼看不出区别。
- **S3 字体**：两种做法里，中文、emoji（✅ ⬜ ⏭️ 🎉）都显示正常，系统字体和 Orca 正文字体也都正常。Orca 正文的字体栈是 `"PingFang SC", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", sans-serif`，全是系统字体。Orca 加载的网页字体只有 `tabler-icons`（已加载），以及 KaTeX、Assistant（都未加载）。卡片用系统字体即可，不需要嵌入网页字体。SVG 当图片用时能不能使用文档里的 `@font-face`（比如图标字体）没有测，卡片里不用图标字体。
- **S4 剪贴板**：在按钮的点击事件里调用 `navigator.clipboard.writeText` 和 `navigator.clipboard.write([new ClipboardItem({ "image/png": blob })])`，都成功，文本和图片都能粘贴到微信、飞书。不经用户点击、直接在控制台调用的情况没有测。
- **S5 图片存进笔记库**：`orca.invokeBackend("upload-asset-binary", "image/png", arrayBuffer)` 返回相对路径，如 `./image-eztr849cve6u1.png`。`orca.utils.getAssetPath` 会把这个相对路径原样返回。
- **S6 图片块的结构**：Orca 手动插入的图片块，`_repr` 是 `{ type: "image", src: "./image-….png" }`；`content` 是一段文字，内容为 `image: ./image-….png` 加上从图片里识别出的文字。用 `core.editor.insertBlock(ref, "lastChild", content, { type: "image", src })` 写入的块能正常显示图片。脚本写入时照抄了样本块的 `content`；实现时 `content` 该写什么还没有定，最简单的是只写 `image: <路径>`，需要再测。
- **S7 一次撤销**：在今天日记末尾，用一个 `invokeGroup` 写入"标题块 + 它下面的图片块"：图片显示正常，标题和图片在一起；按一次撤销，两个块一起去掉（之后 `get-block` 两个块都返回 `null`）。重做没有记录。
- **S8 撤销后 PNG 文件是否还在笔记库里：未确认**。脚本拿 `getAssetPath` 返回的相对路径去读，检查方法本身无效。方案已经接受"撤销后可能留下 PNG"。
