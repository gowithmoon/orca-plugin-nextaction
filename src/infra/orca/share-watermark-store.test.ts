import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrcaError } from "./orca-error";
import {
  createShareWatermarkStore,
  parseShareWatermark,
} from "./share-watermark-store";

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

describe("share watermark persistence", () => {
  const getData = vi.fn<() => Promise<unknown>>();
  const setData = vi.fn<() => Promise<void>>();

  beforeEach(() => {
    getData.mockReset().mockResolvedValue(undefined);
    setData.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal("orca", { plugins: { getData, setData } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([true, false])("reads the stored choice %s", async (enabled) => {
    getData.mockResolvedValue(JSON.stringify(enabled));
    const store = createShareWatermarkStore("test-plugin");
    await expect(store.read()).resolves.toBe(enabled);
    expect(getData).toHaveBeenCalledWith("test-plugin", "shareWatermark");
    expect(setData).not.toHaveBeenCalled();
  });

  it("warns and defaults to enabled when reading fails", async () => {
    const failure = new Error("read failed");
    getData.mockRejectedValue(failure);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(createShareWatermarkStore("test-plugin").read()).resolves.toBe(
      true,
    );
    expect(warn).toHaveBeenCalledWith(
      "[test-plugin] could not read the share watermark",
      failure,
    );
    expect(setData).not.toHaveBeenCalled();
  });

  it("serializes writes and settles only after the last write", async () => {
    let finishFirst!: () => void;
    let finishSecond!: () => void;
    setData.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishFirst = resolve;
        }),
    );
    setData.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishSecond = resolve;
        }),
    );
    const store = createShareWatermarkStore("test-plugin");
    const first = store.write(false);
    const second = store.write(true);
    let settled = false;
    const settling = store.settled().then(() => {
      settled = true;
    });

    await Promise.resolve();
    expect(setData).toHaveBeenCalledExactlyOnceWith(
      "test-plugin",
      "shareWatermark",
      "false",
    );
    expect(settled).toBe(false);
    finishFirst();
    await first;
    await Promise.resolve();
    expect(setData).toHaveBeenNthCalledWith(
      2,
      "test-plugin",
      "shareWatermark",
      "true",
    );
    expect(settled).toBe(false);
    finishSecond();
    await Promise.all([second, settling]);
    expect(settled).toBe(true);
  });

  it("rejects failed writes with OrcaError without preventing queued writes", async () => {
    setData.mockRejectedValueOnce(new Error("disk full"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = createShareWatermarkStore("test-plugin");
    const failed = store.write(false);
    const next = store.write(true);

    await expect(failed).rejects.toBeInstanceOf(OrcaError);
    await expect(failed).rejects.toThrow(
      "could not save the share watermark: disk full",
    );
    await expect(next).resolves.toBeUndefined();
    await expect(store.settled()).resolves.toBeUndefined();
    expect(setData).toHaveBeenLastCalledWith(
      "test-plugin",
      "shareWatermark",
      "true",
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("settles without rejecting even when the final write fails", async () => {
    setData.mockRejectedValue(new Error("disk full"));
    const store = createShareWatermarkStore("test-plugin");
    const failed = store.write(false);
    const settling = store.settled();
    await expect(failed).rejects.toBeInstanceOf(OrcaError);
    await expect(settling).resolves.toBeUndefined();
  });

  it("settles immediately when nothing has been written", async () => {
    await expect(
      createShareWatermarkStore("test-plugin").settled(),
    ).resolves.toBeUndefined();
    expect(setData).not.toHaveBeenCalled();
  });
});
