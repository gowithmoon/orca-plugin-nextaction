import { createShareBooleanStore } from "./share-boolean-store";

export function createShareCustomPropertiesStore(pluginName: string) {
  return createShareBooleanStore(
    pluginName,
    "shareCustomProperties",
    "the share custom properties choice",
    false,
  );
}
