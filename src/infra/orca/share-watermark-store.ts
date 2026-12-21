import {
  createShareBooleanStore,
  parseShareBoolean,
} from "./share-boolean-store";

export function parseShareWatermark(raw: unknown): boolean {
  return parseShareBoolean(raw, true);
}

export function createShareWatermarkStore(pluginName: string) {
  return createShareBooleanStore(
    pluginName,
    "shareWatermark",
    "the share watermark",
    true,
  );
}
