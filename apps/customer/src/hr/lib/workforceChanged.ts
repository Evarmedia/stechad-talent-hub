// The Stechad Assistant changes attendance, leave and approvals from its panel; pages showing them reload (Q69).
const EVENT = "stechad:workforce-changed";
export const announceWorkforceChange = () => window.dispatchEvent(new Event(EVENT));
export const onWorkforceChange = (reload: () => void) => {
  const listener = () => reload();
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
