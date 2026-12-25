import { useLayoutEffect, useRef } from "react";
import type { Motion } from "./themes";

// Plays once and leaves nothing behind, so what it moved is as it was drawn even if it is cut short.
export function play(box: Element, motion: Motion) {
  if (motion === "none" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  box.animate?.([{ opacity: 0, transform: motion === "slide" ? "translateY(24px)" : "none" }, { opacity: 1, transform: "none" }], { duration: 600, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
}

// Makes a section's content appear when someone scrolls to it. What is on screen when the page opens is left alone, and
// so is everything where the browser can't tell what is on screen. The content waits invisible (data-wait, in themes.ts)
// until its first line would show, however it got there: scrolling, a link, the keyboard or find in page. What was
// jumped over counts as reached.
export function useReveal(motion: Motion = "none") {
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = content.current;
    if (!box || motion === "none" || typeof IntersectionObserver === "undefined" || box.getBoundingClientRect().top < window.innerHeight) return;
    const show = () => { observer.disconnect(); delete box.dataset.wait; };
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { show(); play(box, motion); } }, { rootMargin: `1000000px 0px -${getComputedStyle(box).paddingTop}` });
    box.dataset.wait = "";
    observer.observe(box);
    return show;
  }, [motion]);
  return content;
}
