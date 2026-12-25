import { useContext, type CSSProperties } from "react";
import { PageContext } from "./pageContext";
import RichText, { Inlines, RichDoc } from "./RichText";
import { literalDoc, paragraphsOf, plainText, sizeClass, type Doc } from "./richDoc";
import { sideCss } from "./sectionStyles";

// Every text of the page is drawn here, for visitors and in the editor. In the editor a text carries its key
// (data-text) so a click finds it, and becomes the live field while it is edited.
const empty = (doc: Doc) => !plainText(doc).trim();

export function PageTitle({ at, as: Tag, id, className, style, text, rich }: { at: string; as: "h1" | "h2" | "h3" | "summary" | "div"; id?: string; className: string; style?: CSSProperties; text: string; rich?: Doc }) {
  const edit = useContext(PageContext)?.edit;
  const [line] = paragraphsOf(rich ?? literalDoc(text));
  const align = line.attrs?.align;
  const live = edit?.live(at);
  const words = edit && !text.trim() ? <span className="opacity-50">{edit.hint(at)}</span> : <Inlines nodes={line.content} />;
  // Narrow headings sit at one side of a wider section, so the box moves with the alignment.
  return <Tag id={id} className={className} style={{ ...style, whiteSpace: "pre-wrap", ...(align ? { textAlign: align } : {}), ...sideCss(align) }} data-text={edit ? at : undefined}>
    {live ?? (line.attrs?.size ? <span className={`${Tag === "summary" ? "" : "block "}${sizeClass(line.attrs.size)}`}>{words}</span> : words)}
  </Tag>;
}

export function PageBody({ at, className, style, linkStyle, text, rich, literal, asks }: {
  at: string; className: string; style?: CSSProperties; linkStyle?: CSSProperties; text?: string; rich?: Doc; literal?: boolean;
  // Shows its place while it is empty wherever someone is working, not only in the section being worked on.
  asks?: boolean;
}) {
  const edit = useContext(PageContext)?.edit;
  const aligns = rich ? new Set(paragraphsOf(rich).map((block) => block.attrs?.align)) : null;
  const shared = aligns?.size === 1 ? [...aligns][0] : undefined;
  const box = shared === "center" ? "tp-line flex justify-center" : shared === "right" ? "tp-line flex justify-end" : undefined;
  const drawn = rich ? (empty(rich) ? null : <RichDoc doc={rich} className={className} style={style} linkStyle={linkStyle} />)
    : literal ? <p className={`tp-text ${className}`} style={style}>{text}</p> : <RichText text={text} className={className} style={style} linkStyle={linkStyle} />;
  if (!edit) return box ? <div className={box}>{drawn}</div> : drawn;
  const live = edit.live(at, className);
  if (live) return <div className={box} style={{ ...style, "--tp-link": linkStyle?.color ?? "inherit" } as CSSProperties} data-text={at}>{live}</div>;
  const missing = rich ? empty(rich) : !text?.trim();
  // An empty text shows where to click, only in the section being worked on.
  return <div className={box} data-text={at}>{!missing ? drawn : asks || edit.picked === at.split(".")[0] ? <p className={className} style={style}><span className="opacity-50">{edit.hint(at)}</span></p> : null}</div>;
}
