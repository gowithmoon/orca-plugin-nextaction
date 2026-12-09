// The query for every project (#143): blocks carrying the project tag that
// have a parent or an alias, the same rule as for tasks (ADR 0013,
// tag-property-query). A mirror carries no tag of its own and is not
// returned (project-tag, round 2).
import type { QueryDescription2 } from "../../../orca.d.ts";
import {
  allResults,
  inPageOrUnderParent,
  selfAnd,
  tagKind,
} from "./query-protocol";

export function buildProjectQuery(tagName: string): QueryDescription2 {
  return {
    q: {
      kind: selfAnd,
      conditions: [{ kind: tagKind, name: tagName }, inPageOrUnderParent()],
    },
    pageSize: allResults,
  };
}
