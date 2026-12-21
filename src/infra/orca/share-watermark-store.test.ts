import { describe, expect, it } from "vitest";
import { parseShareWatermark } from "./share-watermark-store";

describe("parseShareWatermark", () => {
  it.each([true, false])("restores the saved choice %s", (enabled) => {
    expect(parseShareWatermark(JSON.stringify(enabled))).toBe(enabled);
  });

  it.each([
    undefined,
    null,
    true,
    false,
    0,
    {},
    "",
    "not JSON",
    "tru",
    "null",
    "0",
    "1",
    '"false"',
    "[]",
    '{"enabled":false}',
  ])("defaults to enabled for missing or invalid data: %j", (raw) => {
    expect(parseShareWatermark(raw)).toBe(true);
  });
});
