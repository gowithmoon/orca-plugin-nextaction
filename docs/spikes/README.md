# 技术验证记录

路线图第一步的技术验证（Issue #5–#13），2026-10-06 至 10-07 在测试笔记库中实测（Windows，UTC+8）。Orca 文档没写清楚的行为，以这里的结论为准；写代码时要遵守的部分已汇总到 `docs/ARCHITECTURE.md` 第 4 节"Orca 行为约束"。

| 文件 | Issue | 主题 | 影响的步骤 |
|---|---|---|---|
| [tag-operations.md](./tag-operations.md) | #5、#224 | 打标签、改值、改名、移除标签、撤销、删除块与孤立块；没有属性定义的普通标签在块上的形态与改名（#224 补测） | 第二、三、六步；标签（ADR 0028） |
| [block-properties-json.md](./block-properties-json.md) | #6 | 插件块属性中的 JSON，复制、移动、镜像块 | 第二、三、八、九步 |
| [editor-sidetool-panel.md](./editor-sidetool-panel.md) | #7 | 编辑器工具按钮、插件面板的打开、覆盖与恢复（ADR 0011） | 第一、四步 |
| [status-icon-task-menu.md](./status-icon-task-menu.md) | #8 | 状态图标与任务操作菜单 | 第三步 |
| [journal-capture.md](./journal-capture.md) | #9 | 向日记追加任务，日期与时区 | 第三步及所有涉及日期的步骤 |
| [native-reminder.md](./native-reminder.md) | #10 | Orca 原生提醒（`Reminder` 标签）；第十步补测：修改与移除、插件自己计时和发系统通知、点击通知把 Orca 带到前台（ADR 0022） | 第十步 |
| [block-change-signals.md](./block-change-signals.md) | #11 | 块变更信号与命令后钩子（ADR 0007） | 第四步起的所有视图 |
| [plugin-lifecycle-settings.md](./plugin-lifecycle-settings.md) | #12、#17 | `pluginName`、设置（含保存范围与插件写入）、`load`/`unload`、重启后的面板 | 第一、二、三步 |
| [tag-property-query.md](./tag-property-query.md) | #13 | 按标签属性查询的能力与性能，排除孤立块 | 第二步起的所有查询 |
| [date-subtype.md](./date-subtype.md) | — | 日期属性的 `date` 与 `datetime` 子类型（第二步补测） | 第二步起所有涉及开始日期、截止日期的步骤 |
| [official-task-menus.md](./official-task-menus.md) | — | 用 `tagMenuCommands`、`blockMenuCommands` 承载任务操作（第三步补测，取代自绘图标的点击） | 第三步起的任务操作菜单 |
| [page-task.md](./page-task.md) | — | 页面任务、"有父块或有别名"的查询条件、英文属性名的 `data-` 形态（第三步补测，ADR 0013） | 第三步起的任务识别、查询和状态图标 |
| [multi-choices-created.md](./multi-choices-created.md) | — | 多选属性写入不在选项里的值；块的创建时间（第四步补测） | 第四步起的上下文、标记和收集箱排序 |
| [inbox-anomalous-status.md](./inbox-anomalous-status.md) | #37 | 状态为空或无法识别的任务与"状态为收集箱"的查询（第四步补测） | 第四步起按状态筛选的视图 |
| [plugin-panel-writes.md](./plugin-panel-writes.md) | #39、#40 | 从插件面板写入、日期值的类型、页面任务的文字、插件面板的宽度（第四步验收补测） | 第四步起所有写入和日期读取 |
| [panel-tabs.md](./panel-tabs.md) | — | 1.103 的「显示面板页签」：标题来源、插件面板为什么显示 `(empty)`、注册 API 的有无（读安装包源码） | 面板页签 |
| [capture-initial-properties.md](./capture-initial-properties.md) | #49 | 快速捕获带初始属性一次写入与撤销；`--orca-radius-md`、`--orca-shadow-popup` | 快速捕获；插件的圆角与弹窗阴影 |
| [orca-popup-container.md](./orca-popup-container.md) | #45 | Orca 弹出层的容器、截断与指针处理（读源码）；第二轮实测插件面板里的菜单与子菜单、弹出层的层级；`orca-popup-pointer-logic` 留在 body 上的卡死 | 插件窗口和插件面板中的日期选择器、下拉菜单和右键菜单 |
| [next-action-hierarchy-boolean-deps.md](./next-action-hierarchy-boolean-deps.md) | #52 | 块层级与先后顺序的读法和耗时、布尔属性、依赖的反向查找（第五步开工前） | 第五步的任务图、顺序执行、依赖、放弃 |
| [blockrefs-scope.md](./blockrefs-scope.md) | — | 块引用属性的搜索范围 `typeArgs.scope`，标签改名时的表现（第五步验收补测） | 第五步起的依赖属性 |
| [move-blocks.md](./move-blocks.md) | #64 | 从插件面板移动块：目标块须在缓存中、撤销、子块、页面块、`autoMatchType`；笔记与插件面板之间的拖拽（第六步开工前） | 第六步的拖拽移动 |
| [multi-block-undo.md](./multi-block-undo.md) | #90 | 一个 `invokeGroup` 写多个块的撤销与写入顺序 | 第八步安排下一次时重置后代任务 |
| [group-failure.md](./group-failure.md) | #268 | `invokeGroup` 回调抛错时 Orca 撤回已执行的写入；回调吞掉错误时写入留下 | 所有经过 `invokeGroup` 的写入 |
| [undo-restore-order.md](./undo-restore-order.md) | #269 | 撤销一次安排下一次时插件块属性比标签属性早约 100 ms 还原 | 重复任务的完成与撤销 |
| [orca-fontsize.md](./orca-fontsize.md) | — | `--orca-fontsize-*` 的声明位置与取值，Orca 组件如何取字号 | 插件的字号缩放 |
| [custom-properties.md](./custom-properties.md) | — | 用户在 Orca 中给任务标签加的属性：各类型的定义与值、默认值、删除定义后值的去向（第十二步开工前） | 第十二步的自定义属性；"备注"的读法 |
| [project-tag.md](./project-tag.md) | — | 一个块上两个标签的值、查询、标签菜单与移除；所属项目块引用的值与搜索范围；`insertTag` 不能直接写块引用值；第二轮：镜像块、页面标题的图标、改名后的 `scope`、快速捕获与放弃项目的撤销（第十一步开工前） | 第十一步的项目标签、所属项目、快速捕获 |
| [drag-to-note.md](./drag-to-note.md) | — | 从插件面板拖到笔记：落点换算、写入行内引用 / 只有引用的新块 / 镜像块、焦点与撤销的时序、写完后的光标（第十三步开工前） | 第十三步的拖拽到笔记 |
| [project-board.md](./project-board.md) | #166–#172 | `lastChild` 移到项目块（含页面）末尾与撤销；插件面板里的横向滚动与吸附；`singleChoice` 设置；浏览器能力（第十一步第四阶段开工前） | 第十一步的看板布局 |
| [status-icon-click.md](./status-icon-click.md) | #192 | 点笔记中的状态图标弹出菜单：命中判断、捕获阶段拦截、菜单的容器（第三步那次看不见的原因） | 体验打磨的点状态图标改状态（#193） |
| [slash-commands.md](./slash-commands.md) | #194 | 斜杠命令调用插件的编辑器命令与普通命令 | 体验打磨的斜杠命令（#194） |
| [my-day-hover-grow.md](./my-day-hover-grow.md) | — | 我的一天未排期卡片悬停变大：滚动条宽度与任务列表 320 px 紧凑档的循环 | 我的一天 |
| [task-map-elk.md](./task-map-elk.md) | — | elkjs 在 Orca 中的布局耗时（整张图、逐个容器、Worker），插件文件夹与 `file://` 模块、Worker、CSP；自己写的简化分层布局的耗时与样子（第十七步开工前，ADR 0027） | 第十七步的任务全景图 |
| [task-map-canvas.md](./task-map-canvas.md) | #213、#221 | 插件面板里的画布：滚轮与触控板、Ctrl + 滚轮是否缩放 Orca、指针捕获与拖出面板、中键与右键、快捷键能否到达、Tab 的去向（第十七步开工前） | 第十七步的任务全景图 |
| [orca-ai.md](./orca-ai.md) | #201 | Orca 的三条官方 AI 途径（读源码）；`orca.ai` 带插件工具的返回、Orca 自带工具的调用与"不可用"、多轮、流式与中止、出错；块转 Markdown 丢层级和任务标签，逐块转换各类块的输出、行内引用要求目标在缓存中；倒序插入多个任务一次撤销、`insertBlock` 不需要缓存、同一份父块对象连续 `lastChild` 顺序会反；`batchInsertText` 不提取标签；块菜单多选（第十六步开工前） | 第十六步的 AI 功能 |

后来补测的专题（如 `select-filter.md`：Orca Select 的 `filterFunction` 与额外选项）直接放在本目录，不再逐一列进上表。

验证脚本放在 `.scratch/spikes/`，不纳入版本管理；每份文档里记录了脚本的要点和实际返回。需要新的实测时，按 `CLAUDE.md` 的要求，把验证代码交给用户运行，结论补进这里。
