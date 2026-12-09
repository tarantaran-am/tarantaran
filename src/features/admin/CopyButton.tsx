"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/shared/lib/copy-text";

type Status = "idle" | "copied" | "failed";

export function CopyButton({ text, label, title }: { text: string; label: string; title?: string }) {
  const [status, setStatus] = useState<Status>("idle");

  async function copy() {
    const copied = await copyText(text);
    setStatus(copied ? "copied" : "failed");
    setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={title ?? text}
      className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs whitespace-nowrap text-foreground hover:bg-muted"
    >
      {status === "copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {status === "copied" ? "Скопировано" : status === "failed" ? "Не скопировалось" : label}
    </button>
  );
}
