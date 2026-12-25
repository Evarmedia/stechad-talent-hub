import { createContext, useContext, type MouseEvent, type ReactNode } from "react";
import type { PageSection } from "./api";
import type { BlankColumn, BlankElement, BlankRow } from "./blank";

// How the editor makes the public page editable without a second renderer: the page asks it which text is
// being edited and draws the live field in that text's place. Visitors' pages have no `edit`.
export type Part = "image" | "primary" | "secondary" | "cards" | "form";
// A blank section, or a row, column or element in it.
export type BlankPart = { section: PageSection; row?: BlankRow; column?: BlankColumn; element?: BlankElement };
export type PageEditing = {
  picked: string; part?: Part;
  // What is picked inside a blank section, by its id, and what the editor draws around and in place of each part of one.
  inside?: string;
  frame?: (part: BlankPart, drawn?: ReactNode) => ReactNode;
  // While a text is edited its toolbar takes the place of the section's label.
  typing: boolean;
  onSectionClick: (sectionId: string, event: MouseEvent<HTMLElement>) => void;
  live: (textKey: string, className?: string) => ReactNode | null;
  // What an empty text asks for.
  hint: (textKey: string) => string;
};
export const PageContext = createContext<{ edit?: PageEditing } | null>(null);
export const useEditing = () => useContext(PageContext)?.edit;

// Marks an element people can pick in the editor. Visitors' pages carry no marks.
export const partMark = (edit: PageEditing | undefined, sectionId: string, part: Part) => (edit ? { "data-part": part, "data-picked": (edit.picked === sectionId && edit.part === part) || undefined } : {});
export const insideMark = (edit: PageEditing | undefined, sectionId: string, id: string) => (edit ? { "data-part": "inside", "data-inside": id, "data-picked": (edit.picked === sectionId && edit.inside === id) || undefined } : {});

// Names one text on the page: "hero.title", "about.body", "why.0.title", "why.0.text", and an element's by its id.
export const textKey = (sectionId: string, field: "title" | "body" | "text", item?: number | string) => [sectionId, item, field].filter((part) => part !== undefined).join(".");
