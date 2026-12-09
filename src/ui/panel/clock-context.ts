import * as React from "react";

export const ClockContext = React.createContext<(() => Date) | undefined>(
  undefined,
);

export function useClock(): () => Date {
  const clock = React.useContext(ClockContext);
  if (!clock) throw new Error("useClock must be used inside the plugin panel");
  return clock;
}
