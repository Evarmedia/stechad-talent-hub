import { Fragment, useContext, type CSSProperties, type ReactNode } from "react";
import { PageContext } from "./pageContext";
import { LINK_CLASS, LIST_CLASS, SAFE_LINK, markdownDoc, sizeClass, type Doc, type Inline, type Mark, type Paragraph } from "./richDoc";
import { colorCss } from "./themes";

// Page text drawn as React elements, never as HTML, so it cannot inject markup. Links are checked again here.
const isLink = (mark: Mark): mark is Extract<Mark, { type: "link" }> => mark.type === "link";
// Outermost first, so a colour on a link wins over the link's own colour and underlines take the text's colour.
const ORDER = ["highlight", "color", "bold", "italic", "underline", "strike"] as const;
function styled(text: string, marks: Mark[] = []): ReactNode {
  return ORDER.reduceRight<ReactNode>((inner, type) => {
    const mark = marks.find((row) => row.type === type);
    if (!mark) return inner;
    if (mark.type === "highlight") return <mark style={{ background: colorCss(mark.attrs.color) ?? "transparent", color: "inherit" }}>{inner}</mark>;
    if (mark.type === "color") return <span style={{ color: colorCss(mark.attrs.color) }}>{inner}</span>;
    const Tag = ({ bold: "strong", italic: "em", underline: "u", strike: "s" } as const)[type as "bold" | "italic" | "underline" | "strike"];
    return <Tag>{inner}</Tag>;
  }, text);
}
export function Inlines({ nodes = [], linkStyle }: { nodes?: Inline[]; linkStyle?: CSSProperties }) {
  const editing = Boolean(useContext(PageContext)?.edit);
  const out: ReactNode[] = [];
  for (let at = 0; at < nodes.length; at += 1) {
    const node = nodes[at], key = at;
    if (node.type === "hardBreak") { out.push(<br key={key} />); continue; }
    const href = node.marks?.find(isLink)?.attrs.href;
    if (!href || !SAFE_LINK.test(href)) { out.push(<Fragment key={key}>{styled(node.text, node.marks)}</Fragment>); continue; }
    // One link over differently styled words stays one link.
    const parts = [styled(node.text, node.marks)];
    for (let next = nodes[at + 1]; next?.type === "text" && next.marks?.find(isLink)?.attrs.href === href; next = nodes[at + 1]) { parts.push(styled(next.text, next.marks)); at += 1; }
    out.push(<a key={key} href={href} target="_blank" rel="noopener noreferrer nofollow" tabIndex={editing ? -1 : undefined} className={LINK_CLASS} style={linkStyle}>{parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)}</a>);
  }
  return <>{out}</>;
}

function Block({ block, linkStyle }: { block: Paragraph; linkStyle?: CSSProperties }) {
  return <p data-align={block.attrs?.align} className={sizeClass(block.attrs?.size)} style={block.attrs?.align ? { textAlign: block.attrs.align } : undefined}>
    {block.content?.length ? <Inlines nodes={block.content} linkStyle={linkStyle} /> : <br />}</p>;
}
type Props = { className?: string; style?: CSSProperties; linkStyle?: CSSProperties };
export function RichDoc({ doc, className, style, linkStyle }: Props & { doc: Doc }) {
  return <div className={`tp-text ${className ?? ""}`} style={{ whiteSpace: "pre-wrap", ...style }}>{doc.content.map((block, index) => {
    if (block.type === "paragraph") return <Block key={index} block={block} linkStyle={linkStyle} />;
    const List = block.type === "bulletList" ? "ul" : "ol";
    return <List key={index} className={LIST_CLASS[block.type]}>{block.content.map((item, n) => <li key={n}>{item.content.map((row, i) => <Block key={i} block={row} linkStyle={linkStyle} />)}</li>)}</List>;
  })}</div>;
}
// The older Markdown subset, still used by job descriptions and by page text nobody has edited since.
export default function RichText({ text, ...props }: Props & { text?: string | null }) {
  return text?.trim() ? <RichDoc doc={markdownDoc(text)} {...props} /> : null;
}
