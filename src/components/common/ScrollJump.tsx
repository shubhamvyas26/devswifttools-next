"use client";

import { useEffect, useState } from "react";
import { ArrowDown } from "lucide-react";

/** Bottom-right "to the bottom" button: shown once the page is scrolled, gone near the end, where the footer's Back to top takes over. */
export function ScrollJump() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const check = () => setShow(scrollY > 400 && document.documentElement.scrollHeight - innerHeight - scrollY > 200);
    check();
    addEventListener("scroll", check, { passive: true });
    addEventListener("resize", check);
    return () => { removeEventListener("scroll", check); removeEventListener("resize", check); };
  }, []);
  if (!show) return null;
  const go = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <button type="button" className="scroll-jump" onClick={go} aria-label="Scroll to the bottom" title="To the bottom">
      <ArrowDown size={18} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
