"use client";

import type { ReactNode } from "react";
import { cn } from "cn";
import { useIsOffline } from "@/shared/lib/offline-state";

// A line under a form or button that needs the network, shown only while there is none: a form sent
// now waits and goes out once the connection is back (Next.js retries Server Actions), so it says so
// instead of a "sending…" that seems stuck.
export function OfflineNote({ children, className }: { children: ReactNode; className?: string }) {
  const offline = useIsOffline();
  if (!offline) return null;
  return (
    <p role="status" className={cn("text-xs leading-relaxed", className ?? "text-muted-foreground")}>
      {children}
    </p>
  );
}
