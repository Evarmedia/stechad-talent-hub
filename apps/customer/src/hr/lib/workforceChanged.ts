// The Stechad Assistant changes attendance, leave and approvals from its panel; pages showing them reload (Q69).
const EVENT = "stechad:workforce-changed";
export const announceWorkforceChange = () => window.dispatchEvent(new Event(EVENT));
export const onWorkforceChange = (reload: () => void) => {
  const listener = () => reload();
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
// Someone clocked in, out or said they are still working from a page: the reminder shown on the other pages reads the clock again.
const CLOCK = "stechad:clock-changed";
export const announceClock = () => window.dispatchEvent(new Event(CLOCK));
export const onClockChange = (reload: () => void) => {
  const listener = () => reload(), events = [CLOCK, EVENT];
  events.forEach((event) => window.addEventListener(event, listener));
  return () => events.forEach((event) => window.removeEventListener(event, listener));
};
