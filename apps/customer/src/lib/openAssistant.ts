// Pages (Data answers) open the Stechad Assistant panel with this event.
export const OPEN_ASSISTANT = "stechad:open-assistant";
export const openAssistant = () => window.dispatchEvent(new Event(OPEN_ASSISTANT));
