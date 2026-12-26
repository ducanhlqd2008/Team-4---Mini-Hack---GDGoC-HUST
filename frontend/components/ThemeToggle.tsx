"use client";

import { useSyncExternalStore } from "react";

// The "dark" class on <html> is the source of truth, set before paint by the script in app/layout.tsx.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.classList.contains("dark"), () => false);

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {} // private mode: the choice just isn't remembered
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
      title={dark ? "Chế độ sáng" : "Chế độ tối"}
      className="grid h-8 w-8 place-items-center border-2 border-gray-900 bg-white text-gray-900 shadow-[3px_3px_0_#1f2937]"
    >
      {/* 8x8 pixel icons: sun in dark mode (go light), moon in light mode (go dark). */}
      <svg viewBox="0 0 8 8" className="h-5 w-5" shapeRendering="crispEdges" aria-hidden="true">
        {dark ? (
          <path fill="#facc15" d="M3 0h2v1H3zM3 7h2v1H3zM0 3h1v2H0zM7 3h1v2H7zM1 1h1v1H1zM6 1h1v1H6zM1 6h1v1H1zM6 6h1v1H6zM2 2h4v4H2z" />
        ) : (
          <path fill="currentColor" d="M3 0h3v1H3zM2 1h2v1H2zM1 2h2v2H1zM1 4h2v1H1zM2 5h2v1H2zM2 6h5v1H2zM3 7h3v1H3zM4 5h3v1H4z" />
        )}
      </svg>
    </button>
  );
}
