import { useEffect } from "react";

const MOTION_TARGETS =
  "main > div > section, main > section, main article, main [data-page-motion]";

/** Adds consistent scroll-reveal motion to major content blocks on every route. */
export function PageMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches || !("IntersectionObserver" in window)) return;

    root.classList.add("motion-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("motion-visible");
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -36px 0px",
      },
    );

    const observeContent = () => {
      document.querySelectorAll<HTMLElement>(MOTION_TARGETS).forEach((element) => {
        if (element.dataset["motionObserved"] === "true") return;
        element.dataset["motionObserved"] = "true";
        element.classList.add("motion-item");
        observer.observe(element);
      });
    };

    observeContent();
    const mutations = new MutationObserver(observeContent);
    mutations.observe(document.querySelector("main") ?? document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      mutations.disconnect();
      observer.disconnect();
      root.classList.remove("motion-ready");
    };
  }, []);

  return null;
}
