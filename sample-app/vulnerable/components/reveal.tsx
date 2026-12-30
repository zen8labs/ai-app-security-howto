"use client";

import { useEffect } from "react";

/**
 * Lets every [data-reveal] element on the page rise in gently the first time it is seen.
 * Anything already on screen stays put, and without JavaScript everything is simply visible.
 */
export function Reveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const waiting = new Map<Element, Animation>();
    const observer = new IntersectionObserver(
      (entries) => {
        // Cards that arrive together follow one another.
        entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
          const animation = waiting.get(entry.target);
          animation?.effect?.updateTiming({ delay: i * 110 });
          animation?.play();
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 },
    );

    for (const el of document.querySelectorAll("[data-reveal]")) {
      const box = el.getBoundingClientRect();
      if (box.top < window.innerHeight && box.bottom > 0 && box.left < window.innerWidth) continue;
      const animation = el.animate(
        [{ opacity: 0, translate: "0 32px" }, { opacity: 1, translate: "0 0" }],
        { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
      );
      animation.pause();
      waiting.set(el, animation);
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
      waiting.forEach((animation) => animation.cancel());
    };
  }, []);

  return null;
}
