/** Orca `RefType` codes (plugin-docs/constants/db.md); the only copy. */
export const RefType = {
  Inline: 1,
  /** A tag reference, which holds the tag's property values. */
  Property: 2,
  /** What a block reference property's value points through. */
  RefData: 3,
} as const;
