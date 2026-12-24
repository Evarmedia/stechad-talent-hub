import { createContext, type MouseEvent, type ReactNode } from "react";

// How the editor makes the public page editable without a second renderer: the page asks it which text is
// being edited and draws the live field in that text's place. Visitors' pages have no `edit`.
export type PageEditing = {
  picked: string;
  onSectionClick: (sectionId: string, event: MouseEvent<HTMLElement>) => void;
  live: (textKey: string, className?: string) => ReactNode | null;
};
export const PageContext = createContext<{ edit?: PageEditing } | null>(null);

// Names one text on the page: "hero.title", "about.body", "why.0.title", "why.0.text".
export const textKey = (sectionId: string, field: "title" | "body" | "text", item?: number) => [sectionId, item, field].filter((part) => part !== undefined).join(".");
