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
    async read(): Promise<boolean> {
      try {
        return parseShareWatermark(
          await orca.plugins.getData(pluginName, dataKey),
        );
      } catch (error) {
        console.warn(
          `[${pluginName}] could not read the share watermark`,
          error,
        );
        return true;
      }
    },
    write(enabled: boolean): Promise<void> {
      writing = writing.then(async () => {
        try {
          await orca.plugins.setData(
            pluginName,
            dataKey,
            JSON.stringify(enabled),
          );
        } catch (error) {
          console.warn(
            `[${pluginName}] could not save the share watermark`,
            error,
          );
        }
      });
      return writing;
    },
  };
}
