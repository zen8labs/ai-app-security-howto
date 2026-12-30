"use client";

import { useState } from "react";

export function CopyLink({ path }: { path: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.href).href);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="copy-link">
      <a href={path}>{state === "failed" ? "Press and hold to copy this link" : "Link to this booking"}</a>
      <button type="button" onClick={copy}><span role="status">{state === "copied" ? "Copied" : "Copy link"}</span></button>
    </div>
  );
}
