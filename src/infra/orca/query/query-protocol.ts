import type { QueryItem2 } from "../../../orca.d.ts";

/** Group and condition kinds (src/orca.d.ts, QueryKind*). */
export const selfAnd = 100;
export const selfOr = 101;
export const ancestorAnd = 102;
export const tagKind = 4;
export const textKind = 8;
export const blockKind = 9;
export const blockMatchKind = 12;

/** `query` returns only 20 results unless told otherwise (tag-property-query). */
export const allResults = 100_000;

export function inPageOrUnderParent(): QueryItem2 {
  return {
    kind: selfOr,
    conditions: [
      { kind: blockKind, hasParent: true },
      { kind: blockKind, hasAliases: true },
    ],
  };
}
