import { createContext } from "react";
import type { Color } from "../richDoc";
import type { BrandEntry } from "../themes";

// The page's brand colours, for every colour picker. `add` puts one more in and answers with the reference to use; a
// shared undo group makes adding it and using it one step.
export const PaletteContext = createContext<{ palette: BrandEntry[]; add?: (color: string, group: string) => Color }>({ palette: [] });
