// Block → Project decoding (#143). Values come from the block's reference to
// the project tag block, as a task's come from its reference to the task tag
// (project-tag): a block with both tags holds two references, each with only
// its own tag's values.
import {
  defaultProjectStatus,
  type Project,
  type ProjectChanges,
  type ProjectStatus,
} from "../../../domain/project/project";
import { defaultRating, isRating } from "../../../domain/task/task";
import { PropType } from "../prop-type";
import { textValue } from "./custom-property-codec";
import type { NoteLanguage } from "./names";
import {
  findProjectPropertyKey,
  findProjectStatusKey,
  type ProjectPropertyKey,
  projectPropertyName,
  projectStatusName,
} from "./project-names";
import { reviewOf } from "./review-codec";
import {
  createdValue,
  dateValue,
  findTaskTagRef,
  isOrphan,
  mirrorSourceId,
  numberValue,
  type RawBlock,
  taskText,
} from "./task-codec";
import { dateItem, type RefDataItem } from "./task-encode";

/** What the codec needs to know about the project tag. */
export interface ProjectTagContext {
  tagBlockId: number;
  /** Properties whose definition conflicts; they read as empty (ADR 0008). */
  invalidated: readonly ProjectPropertyKey[];
}

export type ProjectDecodeResult =
  | { kind: "project"; project: Project }
  | { kind: "not-project"; reason: "untagged" | "orphan" }
  /** A mirror carries no data of its own; read `sourceId` instead. */
  | { kind: "mirror"; sourceId: number };

/**
 * The project status item to write to the block's reference to the project
 * tag (#144), as the task status is written (`setRefData`, no `type`).
 * Throws, encoding nothing, when the project status property is invalidated
 * (ADR 0008).
 */
export function encodeProjectStatus(
  status: ProjectStatus,
  tag: {
    language: NoteLanguage;
    invalidated: readonly ProjectPropertyKey[];
  },
): RefDataItem {
  if (tag.invalidated.includes("status")) {
    throw new Error("cannot write invalidated properties: status");
  }
  return {
    name: projectPropertyName("status", tag.language),
    value: projectStatusName(status, tag.language),
  };
}

/**
 * The items to write to the block's reference to the project tag for the
 * properties present in `changes`, and only those, as a task's are written
 * (`encodeTaskChanges`): `null` clears one. Throws, encoding nothing, when
 * any of them is invalidated (ADR 0008).
 */
export function encodeProjectChanges(
  changes: ProjectChanges,
  tag: {
    language: NoteLanguage;
    invalidated: readonly ProjectPropertyKey[];
  },
): RefDataItem[] {
  const keys = (
    ["goal", "start", "due", "importance", "urgency", "sequential"] as const
  ).filter((key) => changes[key] !== undefined);
  const refused = keys.filter((key) => tag.invalidated.includes(key));
  if (refused.length > 0) {
    throw new Error(
      `cannot write invalidated properties: ${refused.join(", ")}`,
    );
  }
  return keys.map((key) => {
    const name = projectPropertyName(key, tag.language);
    switch (key) {
      case "start":
      case "due":
        return dateItem(name, changes[key] ?? null);
      case "sequential":
        // Always with `type: 4`: without it Orca tags nothing and says
        // nothing (next-action-hierarchy-boolean-deps).
        return { name, type: PropType.Boolean, value: changes.sequential };
      default:
        return { name, value: changes[key] };
    }
  });
}

/** 1–7, or 4 for anything else (GLOSSARY: 重要性, 紧急度). */
function ratingValue(value: unknown) {
  const number = numberValue(value);
  return isRating(number) ? number : defaultRating;
}

/**
 * Reads a project. As a task: a journal block or an orphan is none (ADR
 * 0013), a mirror points at its source. An empty or unknown project status
 * reads as planning (GLOSSARY: 项目状态), with nothing written back. Its
 * review plan comes from `nextaction.projectReview` (#274).
 */
export function decodeProject(
  block: RawBlock,
  tag: ProjectTagContext,
): ProjectDecodeResult {
  const sourceId = mirrorSourceId(block);
  if (sourceId !== undefined) return { kind: "mirror", sourceId };
  if (isOrphan(block)) return { kind: "not-project", reason: "orphan" };
  const ref = findTaskTagRef(block.refs, tag.tagBlockId);
  if (!ref) return { kind: "not-project", reason: "untagged" };
  const values = new Map<ProjectPropertyKey, unknown>();
  for (const item of ref.data ?? []) {
    const match = findProjectPropertyKey(item.name);
    if (match && !tag.invalidated.includes(match.key)) {
      values.set(match.key, item.value);
    }
  }
  const status = values.get("status");
  return {
    kind: "project",
    project: {
      id: block.id,
      text: taskText(block),
      status:
        (typeof status === "string"
          ? findProjectStatusKey(status)?.key
          : undefined) ?? defaultProjectStatus,
      goal: textValue(values.get("goal")),
      start: dateValue(values.get("start")),
      due: dateValue(values.get("due")),
      importance: ratingValue(values.get("importance")),
      urgency: ratingValue(values.get("urgency")),
      // Only `true` is on (next-action-hierarchy-boolean-deps).
      sequential: values.get("sequential") === true,
      created: createdValue(block.id, block.created),
      // A plugin block property, apart from the task's (#274).
      review: reviewOf(block, "project"),
    },
  };
}
