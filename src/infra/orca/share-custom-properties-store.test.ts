import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrcaError } from "./orca-error";
import { createShareCustomPropertiesStore } from "./share-custom-properties-store";

describe("share custom properties persistence", () => {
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

  it.each([undefined, null, "invalid JSON", '"true"', true])(
    "defaults to off with no usable choice (%j)",
    async (raw) => {
      getData.mockResolvedValue(raw);
      await expect(
        createShareCustomPropertiesStore("test-plugin").read(),
      ).resolves.toBe(false);
      expect(setData).not.toHaveBeenCalled();
    },
  );

  it.each([true, false])("restores the saved choice %s", async (enabled) => {
    getData.mockResolvedValue(JSON.stringify(enabled));
    await expect(
      createShareCustomPropertiesStore("test-plugin").read(),
    ).resolves.toBe(enabled);
    expect(getData).toHaveBeenCalledWith(
      "test-plugin",
      "shareCustomProperties",
    );
  });

  it("defaults to off when the data cannot be read", async () => {
    getData.mockRejectedValue(new Error("read failed"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(
      createShareCustomPropertiesStore("test-plugin").read(),
    ).resolves.toBe(false);
    expect(setData).not.toHaveBeenCalled();
  });

  it("writes in order and settles after the last write completes", async () => {
    let finishFirst!: () => void;
    let finishLast!: () => void;
    setData.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishFirst = resolve;
        }),
    );
    setData.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishLast = resolve;
        }),
    );
    const store = createShareCustomPropertiesStore("test-plugin");
    const first = store.write(true);
    const last = store.write(false);
    let settled = false;
    const settling = store.settled().then(() => {
      settled = true;
    });

    await Promise.resolve();
    expect(setData).toHaveBeenCalledExactlyOnceWith(
      "test-plugin",
      "shareCustomProperties",
      "true",
    );
    expect(settled).toBe(false);
    finishFirst();
    await first;
    await Promise.resolve();
    expect(setData).toHaveBeenNthCalledWith(
      2,
      "test-plugin",
      "shareCustomProperties",
      "false",
    );
    expect(settled).toBe(false);
    finishLast();
    await Promise.all([last, settling]);
    expect(settled).toBe(true);
  });

  it("settles even when a write fails", async () => {
    setData.mockRejectedValue(new Error("disk full"));
    const store = createShareCustomPropertiesStore("test-plugin");
    const failed = store.write(true);
    await expect(failed).rejects.toBeInstanceOf(OrcaError);
    await expect(store.settled()).resolves.toBeUndefined();
  });
});
