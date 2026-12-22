// Pages and the Stechad Assistant panel talk through window events: Data answers opens the panel, and the panel
// says when it saved or pinned a data answer so Data answers reloads its history and pins.
export const OPEN_ASSISTANT = "stechad:open-assistant";
export const DATA_ANSWERS_CHANGED = "stechad:data-answers-changed";
export const openAssistant = () => window.dispatchEvent(new Event(OPEN_ASSISTANT));
export const announceDataAnswers = () => window.dispatchEvent(new Event(DATA_ANSWERS_CHANGED));
