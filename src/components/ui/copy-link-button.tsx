"use client";

import { useState } from "react";

// Copies a full URL for a path on this site, e.g. "/event/dance-mela"
export function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-md border border-gray-300 px-2.5 py-1 text-xs hover:bg-gray-50"
    >
      {copied ? "Copied!" : "Copy link"}
    </button>
  );
}
