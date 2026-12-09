# 面板页签：插件面板没有标题和图标

2026-12-08，Orca 1.103.0（Linux AppImage，Electron 42.7.0 / Chromium 148）上核对。方法是解包 `app.asar`，读 `out/renderer/assets/index-*.js` 里的面板与页签代码，并对照 [Orca 接口文档](https://orca-studio.com/orcanote-docs/interfaces/types_orca.Orca.html) 的 `panels`。不是脚本实测，升级 Orca 后按文末重查。

## 「显示面板页签」

- 设置键 `ShowPanelTabs`，默认关闭；设置界面上的文字是「显示面板页签」。
- 页签列出的是当前面板缓存的编辑器（`records`），条数超过 1 才显示；上限由 `CachedEditorNum` 决定，默认 3。
- 插件面板走 `goTo` 覆盖一个笔记面板时，该面板的 `records` 会有两条（插件面板和原来的笔记），所以会出现在页签里；用 `addTo` 新开的面板只有一条，不显示页签。

## 标题从哪来

页签、缓存编辑器菜单和导航历史都用同一个函数 `yHe(view, viewArgs)` 取标题：

- `journal`：日期；
- `block`：块的文字；
- `bgraph`：关系图标题；
- 其他视图（包括插件注册的 `${pluginName}.panel`）：空串。

空串在页签里显示为 `(empty)`。图标函数 `q8(view, viewArgs)` 对插件视图也没有返回值，所以插件面板的页签没有图标。`registerPanel(type, renderer)` 只把渲染器存进表里，不读任何标题或图标。

## 插件 API 有没有注册方式

没有。除了安装包，另外核对了三层：

- `plugin-docs/types/orca.md`（仓库里随插件附带的文档）和 [在线接口文档](https://orca-studio.com/orcanote-docs/interfaces/types_orca.Orca.html)；
- `src/orca.d.ts` 的 `panels` 类型，以及 `ViewPanel`、`PanelHistory`、`PanelProps`：都没有 `title`、`name` 或图标字段；
- 2026-12-08 的 GitHub 最新 release 仍是 `v1.103.0`，没有更新的包可查。

三层给出的 `orca.panels` 都只有：

```ts
registerPanel(type: string, renderer: any): void;
unregisterPanel(type: string): void;
```

运行时对象里还有未文档化的 `registerPanelTabActions`、`switchPanelTab`、`closePanelTab`、`closeOtherPanelTabs`。`registerPanelTabActions` 只是 Orca 的页签栏按 `panelId` 登记「切换、关闭、关闭其他」的回调，给快捷键命令用；它不涉及标题，插件调用还会顶掉 Orca 自己登记的回调，不能依赖。

## 结论

1.103 没有注册插件面板名称、页签标题或图标的公开方式。插件侧不能修；不要改 Orca 的页签 DOM，也不要注入全局 CSS 盖标题：页签上没有视图类型标记，认不出哪个属于插件，而且同样的空名还出现在缓存编辑器菜单和导航历史里。

向上游建议给 `registerPanel` 加可选的第三参：

```ts
registerPanel(type: string, renderer: any, options?: {
  title?: string | ((viewArgs: Record<string, any>) => string);
  icon?: string;
}): void;
```

页签、缓存编辑器菜单和导航历史在遇到非 journal/block/bgraph 的视图时查这张表，`unregisterPanel` 时一并清除；`title` 用函数是为了跟随界面语言。退路是让 `yHe` 的 `default` 分支读 `viewArgs.title`，但这个值会存进面板布局，切换语言后不会更新。

升级 Orca 后重查：`yHe` 的 `default` 分支、`registerPanel` 的签名、`orca.panels` 的成员；有变化时再决定插件的面板名怎么注册。
