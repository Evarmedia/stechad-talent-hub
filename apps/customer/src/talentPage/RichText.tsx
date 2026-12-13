import { Fragment, type CSSProperties, type ReactNode } from "react";

// The small Markdown subset the editor offers: paragraphs, "- " lists, **bold**, *italic* and [links](https://…).
// Built as React elements, never as HTML, so page text cannot inject markup.
const SAFE_LINK = /^(https?:\/\/\S+|mailto:[^\s@]+@[^\s@]+)$/i;
function inline(text: string, linkStyle?: CSSProperties): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = `${at}`;
    if (match[1]) out.push(<strong key={key}>{match[1]}</strong>);
    else if (match[2]) out.push(<em key={key}>{match[2]}</em>);
    else if (SAFE_LINK.test(match[4])) out.push(<a key={key} href={match[4]} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2" style={linkStyle}>{match[3]}</a>);
    else out.push(match[3]);
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
export default function RichText({ text, className, style, linkStyle }: { text?: string | null; className?: string; style?: CSSProperties; linkStyle?: CSSProperties }) {
  if (!text?.trim()) return null;
  const blocks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  return <div className={className} style={style}>{blocks.map((block, index) => {
    const lines = block.split("\n");
    if (lines.every((line) => /^[-*] /.test(line.trim()))) return <ul key={index} className="list-disc space-y-1 pl-5">{lines.map((line, n) => <li key={n}>{inline(line.trim().slice(2), linkStyle)}</li>)}</ul>;
    return <p key={index}>{lines.map((line, n) => <Fragment key={n}>{n > 0 && <br />}{inline(line, linkStyle)}</Fragment>)}</p>;
  })}</div>;
}
