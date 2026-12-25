import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const WIDTH = 390, HEIGHT = 844;
// The page as a phone shows it. An iframe is a window of its own, so the page's rules for small screens see a phone's
// width. A portal draws the page into it, so clicks, typing and undo still belong to the editor around it.
export default function PhoneFrame({ onPage, children }: {
  // The page's own document once it is drawn, and null when the preview goes.
  onPage: (page: Document | null) => void; children: ReactNode;
}) {
  const room = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<Document | null>(null);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({ scale: 1, height: HEIGHT });
  useEffect(() => {
    const box = room.current!, measure = () => { const scale = Math.min(1, box.clientWidth / WIDTH) || 1; setSize({ scale, height: Math.min(HEIGHT, box.clientHeight / scale) || HEIGHT }); };
    const observer = new ResizeObserver(measure); observer.observe(box); measure();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!page) return;
    page.documentElement.lang = document.documentElement.lang;
    // A phone draws its scrollbar over the page, so none takes room here.
    page.documentElement.style.scrollbarWidth = "none";
    Object.assign(page.body, { className: "talent-canvas focus:outline-none", tabIndex: -1 }).dataset.pane = "";
    // The app's styles, and the ones added later, such as the text library's.
    const copies = new Map<Element, Element>();
    const copy = () => {
      const sheets = [...document.head.querySelectorAll("link[rel=stylesheet], style")];
      copies.forEach((own, sheet) => { if (!sheets.includes(sheet)) { own.remove(); copies.delete(sheet); } });
      return sheets.filter((sheet) => !copies.has(sheet)).map((sheet) => { const own = page.importNode(sheet, true); copies.set(sheet, own); page.head.append(own); return own; });
    };
    const observer = new MutationObserver(copy); observer.observe(document.head, { childList: true });
    // Pressing in here counts as pressing outside whatever is open around it: menus and pickers close.
    page.addEventListener("pointerdown", () => frame.current?.dispatchEvent(new Event("pointerdown", { bubbles: true })), true);
    let here = true;
    void Promise.all(copy().filter((own) => own.matches("link")).map((own) => new Promise((done) => { own.addEventListener("load", done); own.addEventListener("error", done); }))).then(() => { if (here) setReady(true); });
    return () => { here = false; observer.disconnect(); };
  }, [page]);
  // What the editor draws on the page keeps its size on screen, however small the phone is drawn.
  useEffect(() => { page?.body.style.setProperty("--ui", String(1 / size.scale)); }, [page, size.scale]);
  useEffect(() => { if (!ready) return; onPage(page); return () => onPage(null); }, [ready, page, onPage]);
  return <div ref={room} data-room className="flex h-full justify-center">
    <div className="shrink-0 overflow-hidden rounded-[28px] bg-white shadow-[0_0_0_1px_#cbd5e1,0_4px_16px_rgb(0_0_0/0.08)]" style={{ width: WIDTH * size.scale, height: size.height * size.scale }}>
      <iframe ref={frame} title="Your page on a phone" tabIndex={-1} srcDoc="<!doctype html>" onLoad={(event) => setPage(event.currentTarget.contentDocument)} className="block border-0" style={{ width: WIDTH, height: size.height, transform: `scale(${size.scale})`, transformOrigin: "top left" }} />
    </div>
    {ready && page && createPortal(children, page.body)}
  </div>;
}
