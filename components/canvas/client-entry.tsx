"use client";
import dynamic from "next/dynamic";

// The canvas reads saved state from localStorage, so it renders on the client only.
const CanvasApp = dynamic(() => import("./canvas-app"), {
  ssr: false,
  loading: () => <div className="vc-loading">Loading studio…</div>,
});

export default function StudioEntry() {
  return <CanvasApp />;
}
