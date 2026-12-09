"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { copyText } from "@/shared/lib/copy-text";

type Status = "idle" | "copied" | "failed";

export function CopyLinkButton({ url, labels }: { url: string; labels: Record<Status, string> }) {
  const [status, setStatus] = useState<Status>("idle");

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        size="lg"
        className="h-12 w-full gap-2 text-[15px]"
        onClick={async () => setStatus((await copyText(url)) ? "copied" : "failed")}
      >
        {status === "copied" ? <Check /> : <Copy />}
        {status === "copied" ? labels.copied : labels.idle}
      </Button>
      {status === "failed" && (
        <p role="alert" className="text-sm leading-relaxed text-destructive">
          {labels.failed}
        </p>
      )}
    </div>
  );
}
