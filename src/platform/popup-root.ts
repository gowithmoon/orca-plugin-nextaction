// A popup's React root that exists only while the plugin is loaded, shared by
// the task panel's popups and the project panel's review popup (#274).
import type { FeatureContext } from "./bootstrap";

/**
 * A popup's own React root, which exists only while loaded: rendering outside
 * a load does nothing.
 */
export function rootWhileLoaded(name: string) {
  let render: (node: React.ReactNode) => void = () => {};
  return {
    render: (node: React.ReactNode) => render(node),
    load({ pluginName, registry }: FeatureContext) {
      render = registry.reactRoot(name, null).render;
      registry.add(`${pluginName}.${name}Open`, () => {
        render = () => {};
      });
    },
  };
}
