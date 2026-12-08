import { renderHook, waitFor } from "@testing-library/react";
import { act } from "react";
import { expect, it, vi } from "vitest";
import type { OutboxOp } from "@/shared/lib/outbox";

// What a heart shows: the server's list with the presses still waiting in the send queue laid over it.

const queue = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    ops: [] as OutboxOp[],
    listeners,
    discardOp: vi.fn(),
    set(ops: OutboxOp[]) {
      this.ops = ops;
      listeners.forEach((listener) => listener());
    },
  };
});
vi.mock("@/shared/lib/outbox", () => ({
  getOutbox: () => queue.ops,
  subscribeOutbox: (listener: () => void) => {
    queue.listeners.add(listener);
    return () => queue.listeners.delete(listener);
  },
  discardOp: queue.discardOp,
}));

const { useFavoriteIds } = await import("./store");

function press(id: string, vendorId: string, saved: boolean, status: OutboxOp["status"]): OutboxOp {
  return { id, type: "favorite", payload: { vendorId, saved }, status, createdAt: 0, attempts: 0, nextAttemptAt: 0 };
}

it("lays queued presses over the server's list, and keeps only those the server took", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ids: ["kept", "unsaved-offline"] })),
  );
  queue.ops = [press("1", "saved-offline", true, "pending"), press("2", "unsaved-offline", false, "pending")];

  const { result } = renderHook(() => useFavoriteIds(true));
  await waitFor(() => expect(result.current && [...result.current].sort()).toEqual(["kept", "saved-offline"]));

  // Back online: the server took one press and refused the other.
  act(() => queue.set([press("1", "saved-offline", true, "sent"), press("2", "unsaved-offline", false, "rejected")]));
  expect([...result.current!].sort()).toEqual(["kept", "saved-offline", "unsaved-offline"]);
  expect(queue.discardOp).toHaveBeenCalledWith("1");
  expect(queue.discardOp).toHaveBeenCalledWith("2");

  // Gone from the queue, the taken press stays in the list.
  act(() => queue.set([]));
  expect([...result.current!].sort()).toEqual(["kept", "saved-offline", "unsaved-offline"]);
});
