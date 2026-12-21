import { describeError } from "../../shared/describe-error";
import { OrcaError } from "./orca-error";
import { readPluginDataValue } from "./plugin-data-value";

export function parseShareBoolean(raw: unknown, fallback: boolean): boolean {
  if (typeof raw !== "string") return fallback;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "boolean" ? value : fallback;
  } catch {
    return fallback;
  }
}

export function createShareBooleanStore(
  pluginName: string,
  dataKey: string,
  label: string,
  fallback: boolean,
) {
  let writing = Promise.resolve();
  return {
    read(): Promise<boolean> {
      return readPluginDataValue(
        pluginName,
        dataKey,
        label,
        (raw) => parseShareBoolean(raw, fallback),
        fallback,
      );
    },
    write(enabled: boolean): Promise<void> {
      const operation = writing.then(async () => {
        try {
          await orca.plugins.setData(
            pluginName,
            dataKey,
            JSON.stringify(enabled),
          );
        } catch (error) {
          throw new OrcaError(
            `could not save ${label}: ${describeError(error)}`,
          );
        }
      });
      writing = operation.catch(() => undefined);
      return operation;
    },
    settled(): Promise<void> {
      return writing;
    },
  };
}
