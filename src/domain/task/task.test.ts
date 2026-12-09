import { expect, it } from "vitest";
import { isRating } from "./task";

it("rejects 4.5 as a rating", () => {
  expect(isRating(4.5)).toBe(false);
});
