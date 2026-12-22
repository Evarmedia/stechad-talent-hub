import type { ReactNode } from 'react';

// A small markdown subset for the HR policy (8f): headings, paragraphs, bullet and numbered lists, **bold**,
// *italic*, and http(s)/mailto links. It builds React elements, never HTML, so pasted HTML shows as text.
// `level` is the heading level a "#" becomes, so the policy sits under the page's own headings.
// shortcut: no tables, images, quotes or code blocks; add a markdown library if policies need them.

const INLINE = /\*\*(.+?)\*\*|\*(.+?)\*|_(.+?)_|\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const [, bold, star, under, label, href] = match;
    const key = out.length;
    if (bold) out.push(<strong key={key}>{inline(bold)}</strong>);
    else if (star || under) out.push(<em key={key}>{inline(star || under)}</em>);
    else out.push(<a key={key} href={href} target="_blank" rel="noreferrer" className="text-primary underline">{label}</a>);
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const HEADING = ['text-lg font-semibold mt-6', 'text-base font-semibold mt-5', 'text-sm font-semibold mt-4'];

export function Markdown({ text, level = 3 }: { text: string; level?: number }) {
  const blocks: ReactNode[] = [];
  const open: { paragraph: string[]; list: { ordered: boolean; items: string[] } | null } = { paragraph: [], list: null };
  const flush = () => {
    if (open.paragraph.length) blocks.push(<p key={blocks.length} className="mt-3">{inline(open.paragraph.join(' '))}</p>);
    if (open.list) {
      const items = open.list.items.map((item, index) => <li key={index}>{inline(item)}</li>);
      blocks.push(open.list.ordered ? <ol key={blocks.length} className="mt-3 list-decimal space-y-1 pl-6">{items}</ol> : <ul key={blocks.length} className="mt-3 list-disc space-y-1 pl-6">{items}</ul>);
    }
    open.paragraph = []; open.list = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const item = /^(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(line);
    if (!line) flush();
    else if (heading) {
      flush();
      const depth = Math.min(heading[1].length, 3) - 1;
      const Tag = `h${Math.min(level + depth, 6)}` as 'h3';
      blocks.push(<Tag key={blocks.length} className={HEADING[depth]}>{inline(heading[2])}</Tag>);
    } else if (item) {
      const ordered = Boolean(item[2]);
      if (open.paragraph.length || (open.list && open.list.ordered !== ordered)) flush();
      open.list ||= { ordered, items: [] };
      open.list.items.push(item[3]);
    } else if (open.list && /^\s{2,}/.test(raw)) open.list.items[open.list.items.length - 1] += ` ${line}`; // an indented line continues the item
    else { if (open.list) flush(); open.paragraph.push(line); }
  }
  flush();
  return <>{blocks}</>;
}
