# 分享卡片：画成图片、剪贴板、写进日记

2026-12-20 实测，Windows，OrcaNote 1.106.0（Electron 42.7.0，Chrome 148），`devicePixelRatio` 为 1。脚本在 `.scratch/spikes/share-card.js` 和 `share-journal-image.js`，不纳入版本管理。用于分享（GLOSSARY: 分享、分享卡片）和 ADR 0032。

## 结论

- **S1 foreignObject 能画成 PNG**：一段 HTML 放进 SVG 的 `foreignObject`，用 `data:image/svg+xml` 交给 `Image`，`decode()` 成功；`drawImage` 到 canvas 后 `toBlob` 正常，画布没有被污染。540 × 251 的卡片按 2 倍导出，耗时 58 ms，PNG 约 71 KB。
- **S2 canvas 2D 手绘的效果相同**：用 `fillText`、`roundRect` 画同样的卡片，耗时 11 ms，PNG 约 71 KB。两张图肉眼看不出区别。
- **S3 字体**：两种做法里，中文、emoji（✅ ⬜ ⏭️ 🎉）都显示正常，系统字体和 Orca 正文字体也都正常。Orca 正文的字体栈是 `"PingFang SC", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", sans-serif`，全是系统字体。Orca 加载的网页字体只有 `tabler-icons`（已加载），以及 KaTeX、Assistant（都未加载）。卡片用系统字体即可，不需要嵌入网页字体。SVG 当图片用时能不能使用文档里的 `@font-face`（比如图标字体）没有测，卡片里不用图标字体。
- **S4 剪贴板**：在按钮的点击事件里调用 `navigator.clipboard.writeText` 和 `navigator.clipboard.write([new ClipboardItem({ "image/png": blob })])`，都成功，文本和图片都能粘贴到微信、飞书。不经用户点击、直接在控制台调用的情况没有测。
- **S5 图片存进笔记库**：`orca.invokeBackend("upload-asset-binary", "image/png", arrayBuffer)` 返回相对路径，如 `./image-eztr849cve6u1.png`。`orca.utils.getAssetPath` 会把这个相对路径原样返回。
- **S6 图片块的结构**：Orca 手动插入的图片块，`_repr` 是 `{ type: "image", src: "./image-….png" }`；`content` 是一段文字，内容为 `image: ./image-….png` 加上从图片里识别出的文字。2026-12-21 在 Windows OrcaNote 1.106.0 的测试笔记库用 `.scratch/spikes/share-journal-image2.js` 复测：用 `core.editor.insertBlock(ref, "lastChild", content, { type: "image", src })` 写入，以下三种 `content` 都能显示图片，没有报错：
  - A：`[{ t: "t", v: "image: <相对路径>" }]`，块的 `text` 为 `image: <相对路径>`。实现选 A，只写路径，不加识别文字，最接近手动插入的结构。
  - B：不传 `content`，块没有 `content`，`text` 为 `null`。
  - C：传 `[]`，块的 `text` 为 `"\n"`。
- **S7 一次撤销**：在一个 `invokeGroup` 里，把标题块插为日记的最后一个子块，再把图片块插为标题块的最后一个子块。2026-12-21 用同一脚本复测，图片显示正常，标题和图片在一起；按一次撤销，两个块一起去掉（两次 `get-block` 都返回 `null`）。未验证重做。
- **S8 撤销后 PNG 仍留在笔记库里**：2026-12-21 用同一脚本撤销后，用同一个 `assetPath` 在日记末尾新建图片块，用户确认图片仍能显示。控制台的 `orca.state.repoDir` 为 `null`，`showAsset` 得到的是不可用的 `null/image-….png`，没有拿到绝对路径；复用路径已确认文件没有随撤销删除。
