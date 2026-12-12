import { describe, expect, it } from "vitest";
import { projectTagSchema } from "./project-tag-structure";
import { nameAfterFailedRename, planStartup } from "./startup-plan";
import type { TagSchema } from "./tag-schema";
import { taskTagSchema, taskTagSchemaFor } from "./task-tag-structure";

// Expected definitions written out by hand from spec #16 ("写进笔记的名称").
const zhDefinitions = [
  {
    name: "状态",
    type: 6,
    pos: 0,
    typeArgs: {
      subType: "single",
      defaultEnabled: true,
      default: "收集箱",
      choices: [
        { n: "收集箱", c: "#9e9e9e" },
        { n: "待开始", c: "#2196f3" },
        { n: "进行中", c: "#ff9800" },
        { n: "等待中", c: "#9c27b0" },
        { n: "将来/也许", c: "#795548" },
        { n: "已完成", c: "#4caf50" },
      ],
    },
  },
  {
    name: "重要性",
    type: 3,
    pos: 1,
    typeArgs: { defaultEnabled: true, default: 4 },
  },
  {
    name: "工作量",
    type: 3,
    pos: 2,
    typeArgs: { defaultEnabled: true, default: 4 },
  },
  { name: "开始日期", type: 5, pos: 3, typeArgs: { subType: "date" } },
  { name: "截止日期", type: 5, pos: 4, typeArgs: { subType: "date" } },
  {
    name: "上下文",
    type: 6,
    pos: 5,
    typeArgs: { subType: "multi", choices: [] },
  },
  // No 标记 since #224 (ADR 0028): the properties after it moved up one.
  // Text has no type arguments; written without typeArgs as in the
  // tag-operations spike.
  { name: "备注", type: 1, pos: 6 },
  // Boolean, unchecked by default (next-action-hierarchy-boolean-deps).
  {
    name: "顺序执行",
    type: 4,
    pos: 7,
    typeArgs: { defaultEnabled: true, default: false },
  },
  // Block references (#57): the values are reference IDs (tag-operations
  // A2). The search scope is the task tag's name, which Orca keeps up to date
  // when the tag is renamed (blockrefs-scope spike).
  { name: "依赖", type: 2, pos: 8, typeArgs: { scope: "任务" } },
  // Single choice, "全部" by default (#58); choices without a color, as the
  // plugin adds context choices (multi-choices-created).
  {
    name: "依赖模式",
    type: 6,
    pos: 9,
    typeArgs: {
      subType: "single",
      defaultEnabled: true,
      default: "全部",
      choices: [
        { n: "全部", c: "" },
        { n: "任一", c: "" },
      ],
    },
  },
  // A number, 4 by default, like importance and effort (#79).
  {
    name: "紧急度",
    type: 3,
    pos: 10,
    typeArgs: { defaultEnabled: true, default: 4 },
  },
  // A number with no default (#77): empty reads as 0 days. Written bare,
  // as numbers were in the tag-operations spike.
  { name: "依赖延迟", type: 3, pos: 11 },
  // A block reference (#145). `taskTagSchema` knows no project tag, so no
  // scope; see "search scope of the project" for the one with it.
  { name: "所属项目", type: 2, pos: 12 },
];

const enDefinitions = [
  {
    name: "Status",
    type: 6,
    pos: 0,
    typeArgs: {
      subType: "single",
      defaultEnabled: true,
      default: "Inbox",
      choices: [
        { n: "Inbox", c: "#9e9e9e" },
        { n: "Todo", c: "#2196f3" },
        { n: "Doing", c: "#ff9800" },
        { n: "Waiting", c: "#9c27b0" },
        { n: "Someday", c: "#795548" },
        { n: "Done", c: "#4caf50" },
      ],
    },
  },
  {
    name: "Importance",
    type: 3,
    pos: 1,
    typeArgs: { defaultEnabled: true, default: 4 },
  },
  {
    name: "Effort",
    type: 3,
    pos: 2,
    typeArgs: { defaultEnabled: true, default: 4 },
  },
  { name: "Start", type: 5, pos: 3, typeArgs: { subType: "date" } },
  { name: "Due", type: 5, pos: 4, typeArgs: { subType: "date" } },
  {
    name: "Context",
    type: 6,
    pos: 5,
    typeArgs: { subType: "multi", choices: [] },
  },
  { name: "Notes", type: 1, pos: 6 },
  {
    name: "Sequential",
    type: 4,
    pos: 7,
    typeArgs: { defaultEnabled: true, default: false },
  },
  { name: "Dependencies", type: 2, pos: 8, typeArgs: { scope: "Task" } },
  {
    name: "Dependency mode",
    type: 6,
    pos: 9,
    typeArgs: {
      subType: "single",
      defaultEnabled: true,
      default: "All",
      choices: [
        { n: "All", c: "" },
        { n: "Any", c: "" },
      ],
    },
  },
  {
    name: "Urgency",
    type: 3,
    pos: 10,
    typeArgs: { defaultEnabled: true, default: 4 },
  },
  { name: "Dependency delay", type: 3, pos: 11 },
  { name: "Project", type: 2, pos: 12 },
];

/**
 * A Chinese task tag created before #224: 标记 at 6, the properties after it
 * one further on. Alignment adds only (ADR 0008), so it stays as it is.
 */
const zhDefinitionsWithLabel = [
  ...zhDefinitions.slice(0, 6),
  {
    name: "标记",
    type: 6,
    pos: 6,
    typeArgs: { subType: "multi", choices: [] },
  },
  ...zhDefinitions.slice(6).map((d) => ({ ...d, pos: d.pos + 1 })),
];

/**
 * A tag block as read back from Orca, holding `properties` (in this order)
 * and called by `aliases`.
 */
function tagBlock(properties: unknown[], id = 211, aliases: string[] = []) {
  return {
    id,
    aliases,
    properties: [
      ...properties,
      { name: "_repr", type: 0, pos: null, value: { type: "text" } },
      { name: "_show", type: 0, pos: null },
    ],
  } as never;
}

/** Read-back form of a definition: Orca adds `value: null`. */
const readBack = <T extends object>(definitions: T[]) =>
  definitions.map((definition) => ({ ...definition, value: null }));

const without = (names: string[]) =>
  zhDefinitions.filter((definition) => !names.includes(definition.name));

/** `definitions` for a tag called `tagName`: the dependencies' scope. */
const scopedTo = <T extends { name: string }>(
  definitions: T[],
  tagName: string,
) =>
  definitions.map((definition) =>
    definition.name === "依赖" || definition.name === "Dependencies"
      ? { ...definition, typeArgs: { scope: tagName } }
      : definition,
  );

/** The cache says this tag block was already taken over. */
const takenOver = { tagBlockId: 211, tagName: "任务" };

describe("startup plan", () => {
  it("creates a Chinese task tag in an empty repo with a Chinese interface", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: undefined,
        cache: undefined,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "create", tagName: "任务" },
      writes: zhDefinitions,
    });
  });

  it("creates an English task tag in an empty repo with an English interface", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "Task",
        tagBlock: undefined,
        cache: undefined,
        uiLanguage: "en",
      }),
    ).toEqual({
      action: { kind: "create", tagName: "Task" },
      writes: enDefinitions,
    });
  });

  it("writes nothing when the task tag already has the complete structure", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(zhDefinitions)),
        cache: takenOver,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [],
    });
  });

  it("adds a missing property with its full definition and pos", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(without(["上下文"]))),
        cache: takenOver,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [
        {
          name: "上下文",
          type: 6,
          pos: 5,
          typeArgs: { subType: "multi", choices: [] },
        },
      ],
    });
  });

  it("leaves the 标记 of a tag from before #224 alone, the positions too, with no conflict", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(zhDefinitionsWithLabel)),
        cache: takenOver,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [],
    });
    // A first takeover refuses no tag over it either.
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(zhDefinitionsWithLabel)),
        cache: undefined,
        uiLanguage: "zh",
      }).action,
    ).toEqual({
      kind: "use",
      tagBlockId: 211,
      invalidated: [],
      language: "zh",
    });
  });

  it("appends the sequential property to a task tag that predates it", () => {
    // A tag created before step 5 (#59): the eight earlier properties only.
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(without(["顺序执行"]))),
        cache: takenOver,
        uiLanguage: "en",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [
        {
          name: "顺序执行",
          type: 4,
          pos: 7,
          typeArgs: { defaultEnabled: true, default: false },
        },
      ],
    });
  });

  it("adds a missing status option and keeps the user's options and colors", () => {
    const status = {
      name: "状态",
      type: 6,
      pos: 0,
      value: null,
      typeArgs: {
        subType: "single",
        defaultEnabled: true,
        default: "收集箱",
        // "等待中" deleted; "收集箱" recolored; "放弃" added by the user.
        choices: [
          { n: "收集箱", c: "#000000" },
          { n: "待开始", c: "#2196f3" },
          { n: "放弃", c: "#123456" },
          { n: "进行中", c: "#ff9800" },
          { n: "将来/也许", c: "#795548" },
          { n: "已完成", c: "#4caf50" },
        ],
      },
    };

    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock([status, ...readBack(without(["状态"]))]),
        cache: takenOver,
        uiLanguage: "zh",
      }).writes,
    ).toEqual([
      {
        name: "状态",
        type: 6,
        pos: 0,
        typeArgs: {
          subType: "single",
          defaultEnabled: true,
          default: "收集箱",
          choices: [
            { n: "收集箱", c: "#000000" },
            { n: "待开始", c: "#2196f3" },
            { n: "放弃", c: "#123456" },
            { n: "进行中", c: "#ff9800" },
            { n: "将来/也许", c: "#795548" },
            { n: "已完成", c: "#4caf50" },
            { n: "等待中", c: "#9c27b0" },
          ],
        },
      },
    ]);
  });

  it("switches a default that was turned off back on", () => {
    const importance = {
      name: "重要性",
      type: 3,
      pos: 1,
      value: null,
      typeArgs: { defaultEnabled: false, default: 4 },
    };

    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock([importance, ...readBack(without(["重要性"]))]),
        cache: takenOver,
        uiLanguage: "zh",
      }).writes,
    ).toEqual([
      {
        name: "重要性",
        type: 3,
        pos: 1,
        typeArgs: { defaultEnabled: true, default: 4 },
      },
    ]);
  });

  it("adds the dependencies property to a tag from before step 5, leaving the others as they are", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(without(["依赖"]))),
        cache: takenOver,
        uiLanguage: "en",
      }).writes,
    ).toEqual([{ name: "依赖", type: 2, pos: 8, typeArgs: { scope: "任务" } }]);
  });

  describe("search scope of the dependencies", () => {
    const withDependencies = (typeArgs: unknown) =>
      tagBlock(
        readBack(zhDefinitions).map((definition) =>
          definition.name === "依赖" ? { ...definition, typeArgs } : definition,
        ),
      );

    it("sets the scope to the task tag when the dependencies have none", () => {
      // Orca reads a block-reference property without arguments back as {}.
      expect(
        planStartup(taskTagSchema, {
          tagName: "任务",
          tagBlock: withDependencies({}),
          cache: takenOver,
          uiLanguage: "zh",
        }).writes,
      ).toEqual([
        { name: "依赖", type: 2, pos: 8, typeArgs: { scope: "任务" } },
      ]);
    });

    it("leaves a scope the user chose alone", () => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "任务",
          tagBlock: withDependencies({ scope: "项目" }),
          cache: takenOver,
          uiLanguage: "zh",
        }).writes,
      ).toEqual([]);
    });

    it("uses the new name when the tag is renamed while the plugin was off", () => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "GTD",
          tagBlock: undefined,
          cache: takenOver,
          cachedBlock: tagBlock(
            readBack(zhDefinitions).map((definition) =>
              definition.name === "依赖"
                ? { ...definition, typeArgs: {} }
                : definition,
            ),
            211,
            ["任务"],
          ),
          uiLanguage: "zh",
        }).writes,
      ).toEqual([
        { name: "依赖", type: 2, pos: 8, typeArgs: { scope: "GTD" } },
      ]);
    });

    it("uses the name kept when the new name is taken", () => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "已占用",
          tagBlock: tagBlock([], 300, ["已占用"]),
          cache: takenOver,
          cachedBlock: tagBlock(
            readBack(zhDefinitions).map((definition) =>
              definition.name === "依赖"
                ? { ...definition, typeArgs: {} }
                : definition,
            ),
            211,
            ["任务"],
          ),
          uiLanguage: "zh",
        }).writes,
      ).toEqual([
        { name: "依赖", type: 2, pos: 8, typeArgs: { scope: "任务" } },
      ]);
    });

    it("scopes a newly created tag to its own name", () => {
      const dependencies = planStartup(taskTagSchema, {
        tagName: "GTD",
        tagBlock: undefined,
        cache: undefined,
        uiLanguage: "zh",
      }).writes.find((definition) => definition.name === "依赖");
      expect(dependencies?.typeArgs).toEqual({ scope: "GTD" });
    });
  });

  describe("search scope of the project", () => {
    const scoped = taskTagSchemaFor(() => "项目");
    const withProject = (typeArgs: unknown) =>
      tagBlock(
        readBack(zhDefinitions).map((definition) =>
          definition.name === "所属项目"
            ? { ...definition, typeArgs }
            : definition,
        ),
      );

    it("scopes a newly created tag's project to the project tag", () => {
      const project = planStartup(scoped, {
        tagName: "任务",
        tagBlock: undefined,
        cache: undefined,
        uiLanguage: "zh",
      }).writes.find((definition) => definition.name === "所属项目");
      expect(project).toEqual({
        name: "所属项目",
        type: 2,
        pos: 12,
        typeArgs: { scope: "项目" },
      });
    });

    it("adds the project to a tag from before #145, scoped to the project tag", () => {
      expect(
        planStartup(scoped, {
          tagName: "任务",
          tagBlock: tagBlock(readBack(without(["所属项目"]))),
          cache: takenOver,
          uiLanguage: "zh",
        }).writes,
      ).toEqual([
        { name: "所属项目", type: 2, pos: 12, typeArgs: { scope: "项目" } },
      ]);
    });

    it("sets the scope when the project has none, and leaves one the user chose alone", () => {
      const plan = (typeArgs: unknown) =>
        planStartup(scoped, {
          tagName: "任务",
          tagBlock: withProject(typeArgs),
          cache: takenOver,
          uiLanguage: "zh",
        }).writes;
      expect(plan({})).toEqual([
        { name: "所属项目", type: 2, pos: 12, typeArgs: { scope: "项目" } },
      ]);
      expect(plan({ scope: "书" })).toEqual([]);
    });

    it("writes no scope while the project tag is not ready", () => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "任务",
          tagBlock: withProject({}),
          cache: takenOver,
          uiLanguage: "zh",
        }).writes,
      ).toEqual([]);
    });

    it("invalidates a project the user already has with another type, on a tag already taken over", () => {
      const result = planStartup(scoped, {
        tagName: "任务",
        tagBlock: tagBlock([
          ...readBack(without(["所属项目"])),
          { name: "所属项目", type: 1, pos: 13, value: null },
        ]),
        cache: takenOver,
        uiLanguage: "zh",
      });
      expect(result.action).toEqual({
        kind: "use",
        tagBlockId: 211,
        invalidated: ["project"],
        language: "zh",
      });
      expect(result.writes).toEqual([]);
    });
  });

  it("appends the dependency mode with its choices and default to a tag from before #58", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(without(["依赖模式"]))),
        cache: takenOver,
        uiLanguage: "en",
      }).writes,
    ).toEqual([
      {
        name: "依赖模式",
        type: 6,
        pos: 9,
        typeArgs: {
          subType: "single",
          defaultEnabled: true,
          default: "全部",
          choices: [
            { n: "全部", c: "" },
            { n: "任一", c: "" },
          ],
        },
      },
    ]);
  });

  it("appends the urgency after the existing properties to a tag from before #79", () => {
    // The interface is English, but the tag's names are Chinese (ADR 0009).
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(without(["紧急度"]))),
        cache: takenOver,
        uiLanguage: "en",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [
        {
          name: "紧急度",
          type: 3,
          pos: 10,
          typeArgs: { defaultEnabled: true, default: 4 },
        },
      ],
    });
  });

  it("appends the dependency delay, a number with no default, to a tag from before #77", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(without(["依赖延迟"]))),
        cache: takenOver,
        uiLanguage: "en",
      }).writes,
    ).toEqual([{ name: "依赖延迟", type: 3, pos: 11 }]);
  });

  it("leaves a dependency delay the user gave a default as it is", () => {
    const delay = {
      name: "依赖延迟",
      type: 3,
      pos: 12,
      value: null,
      typeArgs: { defaultEnabled: true, default: 2 },
    };
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock([...readBack(without(["依赖延迟"])), delay]),
        cache: takenOver,
        uiLanguage: "zh",
      }).writes,
    ).toEqual([]);
  });

  it("adds a missing dependency mode option and keeps the ones the user recolored", () => {
    const mode = {
      name: "依赖模式",
      type: 6,
      pos: 10,
      value: null,
      typeArgs: {
        subType: "single",
        defaultEnabled: true,
        default: "全部",
        choices: [{ n: "全部", c: "#4caf50" }],
      },
    };

    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock([...readBack(without(["依赖模式"])), mode]),
        cache: takenOver,
        uiLanguage: "zh",
      }).writes,
    ).toEqual([
      {
        name: "依赖模式",
        type: 6,
        pos: 10,
        typeArgs: {
          subType: "single",
          defaultEnabled: true,
          default: "全部",
          choices: [
            { n: "全部", c: "#4caf50" },
            { n: "任一", c: "" },
          ],
        },
      },
    ]);
  });

  it("names a missing property in the tag's language, not the interface's", () => {
    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock(readBack(without(["备注"]))),
        cache: takenOver,
        uiLanguage: "en",
      }).writes,
    ).toEqual([{ name: "备注", type: 1, pos: 6 }]);
  });

  it("keeps the position of a property the user moved when aligning it", () => {
    const movedEffort = {
      name: "工作量",
      type: 3,
      pos: 9,
      value: null,
      typeArgs: { defaultEnabled: false, default: 4 },
    };

    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock([movedEffort, ...readBack(without(["工作量"]))]),
        cache: takenOver,
        uiLanguage: "zh",
      }).writes,
    ).toEqual([
      {
        name: "工作量",
        type: 3,
        pos: 9,
        typeArgs: { defaultEnabled: true, default: 4 },
      },
    ]);
  });

  it("leaves the user's own properties and options alone, even on a first takeover", () => {
    const withContexts = {
      name: "上下文",
      type: 6,
      pos: 5,
      value: null,
      typeArgs: {
        subType: "multi",
        choices: [
          { n: "家", c: "#2196f3" },
          { n: "公司", c: "#ff9800" },
        ],
      },
    };
    const ownProperty = {
      name: "精力",
      type: 6,
      pos: 8,
      value: null,
      typeArgs: { subType: "single", choices: [{ n: "高", c: "#f44336" }] },
    };

    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock([
          withContexts,
          ownProperty,
          ...readBack(without(["上下文"])),
        ]),
        cache: undefined,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [],
    });
  });

  it("goes by most of the tag's properties when one carries a name of the other language", () => {
    // The user added a property of their own that happens to be called
    // "Label"; the tag is still Chinese and lacks "备注".
    const ownLabel = { name: "Label", type: 1, pos: 9, value: null };

    expect(
      planStartup(taskTagSchema, {
        tagName: "任务",
        tagBlock: tagBlock([ownLabel, ...readBack(without(["备注"]))]),
        cache: takenOver,
        uiLanguage: "en",
      }).writes,
    ).toEqual([{ name: "备注", type: 1, pos: 6 }]);
  });

  it("plans nothing more once its writes are applied", () => {
    // A tag the user has worn down: options removed and recolored, a default
    // switched off, a property deleted, one of their own added.
    const worn: ({ name: string } & Record<string, unknown>)[] = [
      {
        name: "状态",
        type: 6,
        pos: 0,
        value: null,
        typeArgs: {
          subType: "single",
          choices: [
            { n: "放弃", c: "#123456" },
            { n: "收集箱", c: "#000000" },
          ],
        },
      },
      {
        name: "重要性",
        type: 3,
        pos: 1,
        value: null,
        typeArgs: { defaultEnabled: false, default: 4 },
      },
      { name: "精力", type: 1, pos: 8, value: null },
      ...readBack(without(["状态", "重要性", "备注"])),
    ];
    const input = (properties: unknown[]) => ({
      tagName: "任务",
      tagBlock: tagBlock(properties),
      cache: takenOver,
      uiLanguage: "zh" as const,
    });

    const first = planStartup(taskTagSchema, input(worn));
    expect(first.writes).not.toEqual([]);

    // Orca's setProperties: merges by name, replaces typeArgs as a whole
    // (tag-operations spike).
    const applied: typeof worn = worn.map((property) => {
      const write = first.writes.find((w) => w.name === property.name);
      return write ? { ...write, value: null } : property;
    });
    for (const write of first.writes) {
      if (!applied.some((property) => property.name === write.name)) {
        applied.push({ ...write, value: null });
      }
    }

    expect(planStartup(taskTagSchema, input(applied)).writes).toEqual([]);
  });

  describe("conflicting definitions", () => {
    // A user's own tag that happens to share the name: "状态" is a number.
    const numericStatus = { name: "状态", type: 3, pos: 0, value: null };
    const foreignTag = tagBlock([numericStatus], 305);

    it.each([
      ["there is no cache", undefined],
      [
        "the cache points at another block",
        { tagBlockId: 211, tagName: "任务" },
      ],
    ])("refuses a first takeover and writes nothing when %s", (_, cache) => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "任务",
          tagBlock: foreignTag,
          cache,
          uiLanguage: "zh",
        }),
      ).toEqual({
        action: { kind: "refuse", conflicts: ["status"], language: "zh" },
        writes: [],
      });
    });

    it("invalidates only the conflicting property of a tag already taken over", () => {
      // The user turned "重要性" into a single choice and deleted "上下文".
      const singleChoiceImportance = {
        name: "重要性",
        type: 6,
        pos: 1,
        value: null,
        typeArgs: { subType: "single", choices: [] },
      };

      expect(
        planStartup(taskTagSchema, {
          tagName: "任务",
          tagBlock: tagBlock([
            singleChoiceImportance,
            ...readBack(without(["重要性", "上下文"])),
          ]),
          cache: takenOver,
          uiLanguage: "zh",
        }),
      ).toEqual({
        action: {
          kind: "use",
          tagBlockId: 211,
          invalidated: ["importance"],
          language: "zh",
        },
        writes: [
          {
            name: "上下文",
            type: 6,
            pos: 5,
            typeArgs: { subType: "multi", choices: [] },
          },
        ],
      });
    });

    it("treats a date property with a different subtype as a conflict", () => {
      const dateTimeDue = {
        name: "截止日期",
        type: 5,
        pos: 4,
        value: null,
        typeArgs: { subType: "datetime" },
      };

      expect(
        planStartup(taskTagSchema, {
          tagName: "任务",
          tagBlock: tagBlock([dateTimeDue, ...readBack(without(["截止日期"]))]),
          cache: takenOver,
          uiLanguage: "zh",
        }),
      ).toEqual({
        action: {
          kind: "use",
          tagBlockId: 211,
          invalidated: ["due"],
          language: "zh",
        },
        writes: [],
      });
    });
  });
  describe("rename while the plugin was off", () => {
    // The user renamed "任务" to "GTD" in the settings while the plugin was
    // disabled: no block is called "GTD", the cached block is still "任务".
    const renamedInSettings = { tagBlockId: 211, tagName: "任务" };

    it("renames the cached tag instead of creating one", () => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "GTD",
          tagBlock: undefined,
          cache: renamedInSettings,
          cachedBlock: tagBlock(readBack(zhDefinitions), 211, ["任务"]),
          uiLanguage: "en",
        }),
      ).toEqual({
        action: {
          kind: "rename",
          from: "任务",
          to: "GTD",
          tagBlockId: 211,
          invalidated: [],
          language: "zh",
        },
        writes: [],
      });
    });

    it.each([
      ["the block was reused for something else", tagBlock([])],
      [
        "the tag was renamed in Orca itself",
        tagBlock(readBack(zhDefinitions), 211, ["别的名字"]),
      ],
      ["the block no longer exists", undefined],
    ])("creates a tag under the new name when %s", (_, cachedBlock) => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "GTD",
          tagBlock: undefined,
          cache: renamedInSettings,
          cachedBlock,
          uiLanguage: "zh",
        }),
      ).toEqual({
        action: { kind: "create", tagName: "GTD" },
        writes: scopedTo(zhDefinitions, "GTD"),
      });
    });

    describe("onto a name another block already has", () => {
      // The user renamed "任务" to "NA已占用" in the settings while the plugin
      // was disabled, and a page is already called "NA已占用" (ADR 0002).
      const cachedTag = tagBlock(readBack(zhDefinitions), 211, ["任务"]);

      it.each([
        ["a plain page", tagBlock([], 305, ["NA已占用"])],
        [
          "a page that would pass a takeover",
          tagBlock(readBack(zhDefinitions), 305, ["NA已占用"]),
        ],
      ])("keeps the cached tag rather than taking over %s", (_, page) => {
        expect(
          planStartup(taskTagSchema, {
            tagName: "NA已占用",
            tagBlock: page,
            cache: renamedInSettings,
            cachedBlock: cachedTag,
            uiLanguage: "zh",
          }),
        ).toEqual({
          action: {
            kind: "revert",
            tagBlockId: 211,
            tagName: "任务",
            requested: "NA已占用",
            invalidated: [],
            language: "zh",
          },
          writes: [],
        });
      });

      it("still aligns the cached tag it keeps", () => {
        const plan = planStartup(taskTagSchema, {
          tagName: "NA已占用",
          tagBlock: tagBlock([], 305, ["NA已占用"]),
          cache: renamedInSettings,
          cachedBlock: tagBlock(readBack(without(["备注"])), 211, ["任务"]),
          uiLanguage: "zh",
        });
        expect(plan.action.kind).toBe("revert");
        expect(plan.writes).toEqual([{ name: "备注", type: 1, pos: 6 }]);
      });

      it("goes by the name when the cached block is no longer the tag", () => {
        expect(
          planStartup(taskTagSchema, {
            tagName: "NA已占用",
            tagBlock: tagBlock(readBack(zhDefinitions), 305, ["NA已占用"]),
            cache: renamedInSettings,
            cachedBlock: tagBlock(readBack(zhDefinitions), 211, ["别的名字"]),
            uiLanguage: "zh",
          }).action,
        ).toEqual({
          kind: "use",
          tagBlockId: 305,
          invalidated: [],
          language: "zh",
        });
      });
    });

    it("goes by the name alone when the cache is lost", () => {
      expect(
        planStartup(taskTagSchema, {
          tagName: "GTD",
          tagBlock: tagBlock(readBack(zhDefinitions), 305),
          cache: undefined,
          uiLanguage: "zh",
        }),
      ).toEqual({
        action: {
          kind: "use",
          tagBlockId: 305,
          invalidated: [],
          language: "zh",
        },
        writes: [],
      });
      expect(
        planStartup(taskTagSchema, {
          tagName: "GTD",
          tagBlock: undefined,
          cache: undefined,
          uiLanguage: "zh",
        }).action,
      ).toEqual({ kind: "create", tagName: "GTD" });
    });
  });
});

describe("startup plan for the project tag", () => {
  // Written out by hand from #140 "项目标签的结构": the colors are the task
  // status colors of the like status (planning as todo, active as doing,
  // paused as waiting).
  const zhProjectDefinitions = [
    {
      name: "项目状态",
      type: 6,
      pos: 0,
      typeArgs: {
        subType: "single",
        defaultEnabled: true,
        default: "规划中",
        choices: [
          { n: "规划中", c: "#2196f3" },
          { n: "进行中", c: "#ff9800" },
          { n: "暂停中", c: "#9c27b0" },
          { n: "将来/也许", c: "#795548" },
          { n: "已完成", c: "#4caf50" },
        ],
      },
    },
    { name: "目标", type: 1, pos: 1 },
    { name: "开始日期", type: 5, pos: 2, typeArgs: { subType: "date" } },
    { name: "截止日期", type: 5, pos: 3, typeArgs: { subType: "date" } },
    {
      name: "重要性",
      type: 3,
      pos: 4,
      typeArgs: { defaultEnabled: true, default: 4 },
    },
    {
      name: "紧急度",
      type: 3,
      pos: 5,
      typeArgs: { defaultEnabled: true, default: 4 },
    },
    {
      name: "顺序执行",
      type: 4,
      pos: 6,
      typeArgs: { defaultEnabled: true, default: false },
    },
  ];

  it("creates a Chinese project tag with its own definitions", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "项目",
        tagBlock: undefined,
        cache: undefined,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "create", tagName: "项目" },
      writes: zhProjectDefinitions,
    });
  });

  it("creates an English project tag with English names", () => {
    const plan = planStartup(projectTagSchema, {
      tagName: "Project",
      tagBlock: undefined,
      cache: undefined,
      uiLanguage: "en",
    });
    expect(plan.writes.map((definition) => definition.name)).toEqual([
      "Project status",
      "Goal",
      "Start",
      "Due",
      "Importance",
      "Urgency",
      "Sequential",
    ]);
    expect(plan.writes[0]?.typeArgs).toEqual({
      subType: "single",
      defaultEnabled: true,
      default: "Planning",
      choices: [
        { n: "Planning", c: "#2196f3" },
        { n: "Active", c: "#ff9800" },
        { n: "Paused", c: "#9c27b0" },
        { n: "Someday", c: "#795548" },
        { n: "Done", c: "#4caf50" },
      ],
    });
  });

  it("takes over a tag of that name with no conflicting property, adding what is missing", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "项目",
        tagBlock: tagBlock(readBack(zhProjectDefinitions.slice(0, 4))),
        cache: undefined,
        uiLanguage: "en",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: zhProjectDefinitions.slice(4),
    });
  });

  it("appends the sequential property to a project tag that predates it, the rest left alone (ADR 0030)", () => {
    // A tag created before 1.2.0: the six earlier properties only.
    expect(
      planStartup(projectTagSchema, {
        tagName: "项目",
        tagBlock: tagBlock(readBack(zhProjectDefinitions.slice(0, 6))),
        cache: { tagBlockId: 211, tagName: "项目" },
        uiLanguage: "en",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [
        {
          name: "顺序执行",
          type: 4,
          pos: 6,
          typeArgs: { defaultEnabled: true, default: false },
        },
      ],
    });
  });

  it("names the appended sequential property in the tag's language, not the interface's (ADR 0009)", () => {
    const english = planStartup(projectTagSchema, {
      tagName: "Project",
      tagBlock: undefined,
      cache: undefined,
      uiLanguage: "en",
    }).writes.slice(0, 6);
    expect(
      planStartup(projectTagSchema, {
        tagName: "Project",
        tagBlock: tagBlock(readBack(english), 211, ["Project"]),
        cache: { tagBlockId: 211, tagName: "Project" },
        uiLanguage: "zh",
      }).writes,
    ).toEqual([
      {
        name: "Sequential",
        type: 4,
        pos: 6,
        typeArgs: { defaultEnabled: true, default: false },
      },
    ]);
  });

  it("refuses a first takeover when a property conflicts", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "项目",
        tagBlock: tagBlock([{ name: "目标", type: 3, pos: 1, value: null }]),
        cache: undefined,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "refuse", conflicts: ["goal"], language: "zh" },
      writes: [],
    });
  });

  it("invalidates a property changed to another type on a tag already taken over", () => {
    const changed = readBack(zhProjectDefinitions).map((definition) =>
      definition.name === "重要性" ? { ...definition, type: 1 } : definition,
    );
    expect(
      planStartup(projectTagSchema, {
        tagName: "项目",
        tagBlock: tagBlock(changed),
        cache: { tagBlockId: 211, tagName: "项目" },
        uiLanguage: "zh",
      }).action,
    ).toEqual({
      kind: "use",
      tagBlockId: 211,
      invalidated: ["importance"],
      language: "zh",
    });
  });

  it("renames the cached project tag when the name was changed while the plugin was off", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "PRJ",
        tagBlock: undefined,
        cache: { tagBlockId: 211, tagName: "项目" },
        cachedBlock: tagBlock(readBack(zhProjectDefinitions), 211, ["项目"]),
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: {
        kind: "rename",
        from: "项目",
        to: "PRJ",
        tagBlockId: 211,
        invalidated: [],
        language: "zh",
      },
      writes: [],
    });
  });
});

describe("startup plan for a tag other than the task tag", () => {
  // A made-up tag with two properties, standing in for the project tag (#140).
  type BookKey = "shelf" | "pages";
  const bookNames: Record<BookKey, Record<"zh" | "en", string>> = {
    shelf: { zh: "书架", en: "Shelf" },
    pages: { zh: "页数", en: "Pages" },
  };
  const bookSchema: TagSchema<BookKey> = {
    keys: ["shelf", "pages"],
    defaultNames: { zh: "书", en: "Book" },
    propertyName: (key, language) => bookNames[key][language],
    findPropertyKey(name) {
      for (const key of ["shelf", "pages"] as const) {
        for (const language of ["zh", "en"] as const) {
          if (bookNames[key][language] === name) return { key, language };
        }
      }
      return undefined;
    },
    definitions: (language, tagName) => [
      {
        name: bookNames.shelf[language],
        type: 2,
        pos: 0,
        typeArgs: { scope: tagName },
      },
      { name: bookNames.pages[language], type: 3, pos: 1 },
    ],
  };
  const zhBook = [
    { name: "书架", type: 2, pos: 0, typeArgs: { scope: "书" } },
    { name: "页数", type: 3, pos: 1 },
  ];

  it("creates the tag with that tag's own definitions", () => {
    expect(
      planStartup(bookSchema, {
        tagName: "书",
        tagBlock: undefined,
        cache: undefined,
        uiLanguage: "zh",
      }),
    ).toEqual({ action: { kind: "create", tagName: "书" }, writes: zhBook });
  });

  it("goes by that tag's property names for the tag's language", () => {
    expect(
      planStartup(bookSchema, {
        tagName: "Book",
        tagBlock: tagBlock([{ name: "页数", type: 3, pos: 1, value: null }]),
        cache: undefined,
        uiLanguage: "en",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [{ name: "书架", type: 2, pos: 0, typeArgs: { scope: "Book" } }],
    });
  });

  it("refuses a first takeover with that tag's conflicting keys", () => {
    expect(
      planStartup(bookSchema, {
        tagName: "书",
        tagBlock: tagBlock([{ name: "页数", type: 1, pos: 1, value: null }]),
        cache: undefined,
        uiLanguage: "zh",
      }),
    ).toEqual({
      action: { kind: "refuse", conflicts: ["pages"], language: "zh" },
      writes: [],
    });
  });

  it("treats a task tag property name on it as the user's own", () => {
    // "Status" names a task tag property, not one of this tag's: it neither
    // conflicts nor decides the language.
    expect(
      planStartup(bookSchema, {
        tagName: "书",
        tagBlock: tagBlock([
          { name: "Status", type: 3, pos: 0, value: null },
          ...readBack(zhBook),
        ]),
        cache: { tagBlockId: 211, tagName: "书" },
        uiLanguage: "en",
      }),
    ).toEqual({
      action: { kind: "use", tagBlockId: 211, invalidated: [], language: "zh" },
      writes: [],
    });
  });
});

describe("startup plan next to the other plugin tag (#253)", () => {
  // Block 211 is the task tag, called "任务"; the project tag is starting.
  const taskTagBlock = tagBlock(readBack(zhDefinitions), 211, ["任务"]);

  it("does not take over the other tag's block found by the name", () => {
    // No cache: the project tag was refused or failed before, and the user
    // then typed the task tag's name. The shared properties do not conflict.
    expect(
      planStartup(projectTagSchema, {
        tagName: "任务",
        tagBlock: taskTagBlock,
        cache: undefined,
        otherTag: { tagBlockId: 211 },
        uiLanguage: "zh",
      }),
    ).toEqual({ action: { kind: "otherTag" }, writes: [] });
  });

  it("keeps its own cached tag when the new name is the other tag's", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "任务",
        tagBlock: taskTagBlock,
        cache: { tagBlockId: 305, tagName: "项目" },
        cachedBlock: tagBlock([], 305, ["项目"]),
        otherTag: { tagBlockId: 211 },
        uiLanguage: "zh",
      }).action,
    ).toMatchObject({
      kind: "revert",
      tagBlockId: 305,
      tagName: "项目",
      requested: "任务",
    });
  });

  it("does not rename the other tag's block its own cache points at", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "PRJ",
        tagBlock: undefined,
        cache: { tagBlockId: 211, tagName: "任务" },
        cachedBlock: taskTagBlock,
        otherTag: { tagBlockId: 211 },
        uiLanguage: "zh",
      }).action,
    ).toEqual({ kind: "create", tagName: "PRJ" });
  });

  it("does not go on using the other tag's block it already took over", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "任务",
        tagBlock: taskTagBlock,
        cache: { tagBlockId: 211, tagName: "任务" },
        otherTag: { tagBlockId: 211 },
        uiLanguage: "zh",
      }).action,
    ).toEqual({ kind: "otherTag" });
  });

  it("goes by the other tag's cache only while its block still has that name", () => {
    // Before the task tag has started, only its cache tells its block.
    expect(
      planStartup(projectTagSchema, {
        tagName: "任务",
        tagBlock: taskTagBlock,
        cache: undefined,
        otherTag: { tagBlockId: 211, tagName: "任务" },
        uiLanguage: "zh",
      }).action,
    ).toEqual({ kind: "otherTag" });
    // The task tag was deleted and its ID reused for an unrelated page.
    expect(
      planStartup(projectTagSchema, {
        tagName: "某页面",
        tagBlock: tagBlock([], 211, ["某页面"]),
        cache: undefined,
        otherTag: { tagBlockId: 211, tagName: "任务" },
        uiLanguage: "zh",
      }).action.kind,
    ).toBe("use");
  });

  it("takes over a block of that name that is not the other tag's", () => {
    expect(
      planStartup(projectTagSchema, {
        tagName: "任务",
        tagBlock: taskTagBlock,
        cache: undefined,
        otherTag: { tagBlockId: 400 },
        uiLanguage: "zh",
      }).action.kind,
    ).toBe("use");
  });
});

describe("the name a tag has after its rename failed (#256)", () => {
  const rename = { from: "任务", to: "GTD", tagBlockId: 211 };

  it("is the old name when the tag still has it", () => {
    expect(nameAfterFailedRename(rename, { from: 211, to: undefined })).toBe(
      "任务",
    );
  });

  it("is the new name when the rename went through after all", () => {
    expect(nameAfterFailedRename(rename, { from: undefined, to: 211 })).toBe(
      "GTD",
    );
  });

  it.each([
    ["the tag is gone", { from: undefined, to: undefined }],
    ["both names belong to other blocks", { from: 305, to: 306 }],
  ])("is unknown when %s", (_, owners) => {
    expect(nameAfterFailedRename(rename, owners)).toBeUndefined();
  });
});
