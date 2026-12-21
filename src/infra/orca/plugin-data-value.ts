export async function readPluginDataValue<Value>(
  pluginName: string,
  dataKey: string,
  label: string,
  parse: (raw: unknown) => Value,
  fallback: Value,
): Promise<Value> {
  try {
    return parse(await orca.plugins.getData(pluginName, dataKey));
  } catch (error) {
    console.warn(`[${pluginName}] could not read ${label}`, error);
    return fallback;
  }
}
