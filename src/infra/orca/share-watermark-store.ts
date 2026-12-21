import { describeError } from "../../shared/describe-error";
import { OrcaError } from "./orca-error";
import { readPluginDataValue } from "./plugin-data-value";

const dataKey = "shareWatermark";

export function parseShareWatermark(raw: unknown): boolean {
  if (typeof raw !== "string") return true;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "boolean" ? value : true;
  } catch {
    return true;
  }
}

export function createShareWatermarkStore(pluginName: string) {
  let writing = Promise.resolve();
  return {
    read(): Promise<boolean> {
      return readPluginDataValue(
        pluginName,
        dataKey,
        "the share watermark",
        parseShareWatermark,
        true,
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
            `could not save the share watermark: ${describeError(error)}`,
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
