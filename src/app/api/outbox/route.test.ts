// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_DRAFT } from "@/features/invitations/content";

// The queue's endpoint with the database and the session stood in for: what it answers decides
// whether the device sends again, keeps waiting or gives up, so the contract is what is checked.

const db = vi.hoisted(() => ({
  rsvp: { findUnique: vi.fn(), count: vi.fn(), createMany: vi.fn() },
  invitation: { findFirst: vi.fn(), update: vi.fn(), count: vi.fn(), create: vi.fn() },
  vendorLead: { findUnique: vi.fn(), count: vi.fn(), createMany: vi.fn() },
  vendor: { findFirst: vi.fn() },
  favorite: { createMany: vi.fn(), deleteMany: vi.fn() },
}));
const auth = vi.hoisted(() => ({ getAccount: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: { VISITOR_HASH_SALT: "salt" } }));
vi.mock("@/shared/lib/db", () => ({ prisma: db }));
vi.mock("@/features/auth/dal", () => auth);
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/shared/lib/site-settings", async () => {
  const { shownVendorWhere } = await import("@/shared/lib/vendor-status");
  return { getShownVendorWhere: async () => shownVendorWhere(false) };
});
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/features/vendor/lead-notification", () => ({ notifyNewLead: vi.fn() }));

const { POST } = await import("./route");

const ID = "0b6f4e8a-3c1d-4f7e-9a2b-5c8d7e6f1a2b";
const INVITATION_ID = "5f0c2a1e-7b3d-4e9f-8a6c-1d2e3f4a5b6c";

function send(body: unknown, origin = "https://tarantaran.am") {
  return POST(
    new Request("https://tarantaran.am/api/outbox", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin, Host: "tarantaran.am" },
      body: JSON.stringify(body),
    }),
  );
}

const rsvp = {
  id: ID,
  type: "rsvp",
  payload: { slug: "aram-lilit", answer: { name: "Ani", attending: "no", comment: "" } },
};

const stored = {
  id: INVITATION_ID,
  slug: "aram-lilit",
  template: "classic",
  language: "hy",
  partnerOne: "Aram",
  partnerTwo: "Lilit",
  startsAt: new Date("2027-06-12T16:00:00+04:00"),
  venueName: "Hall",
  venueAddress: null,
  mapUrl: null,
  schedule: [],
  dressCode: null,
  message: null,
  rsvpDeadline: null,
};
const base = { ...EMPTY_DRAFT, partnerOne: "Aram", partnerTwo: "Lilit", date: "2027-06-12", venueName: "Hall" };

beforeEach(() => {
  vi.clearAllMocks();
  auth.getAccount.mockResolvedValue({ id: "account", role: "couple" });
});

describe("/api/outbox", () => {
  it("refuses other sites and malformed operations for good", async () => {
    expect((await send(rsvp, "https://evil.example")).status).toBe(403);
    expect((await send({ id: "not-a-uuid", type: "rsvp", payload: {} })).status).toBe(400);
  });

  it("saves an answer under the device's id, once", async () => {
    db.rsvp.findUnique.mockResolvedValueOnce(null);
    db.invitation.findFirst.mockResolvedValueOnce({
      ...stored,
      isPublished: true,
      startsAt: new Date(Date.now() + 1e10),
    });
    db.rsvp.count.mockResolvedValueOnce(0);
    const first = await send(rsvp);
    expect(await first.json()).toEqual({ status: "sent" });
    expect(db.rsvp.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: [expect.objectContaining({ id: ID, name: "Ani" })], skipDuplicates: true }),
    );

    // Sent again after the reply got lost: already there, nothing more is written, even if closed now.
    db.rsvp.findUnique.mockResolvedValueOnce({ id: ID });
    const again = await send(rsvp);
    expect(await again.json()).toEqual({ status: "sent" });
    expect(db.rsvp.createMany).toHaveBeenCalledTimes(1);
  });

  it("says when answers have closed", async () => {
    db.rsvp.findUnique.mockResolvedValueOnce(null);
    db.invitation.findFirst.mockResolvedValueOnce(null);
    expect(await (await send(rsvp)).json()).toEqual({ status: "closed" });
  });

  it("asks for signing in again before changing an account", async () => {
    auth.getAccount.mockResolvedValueOnce(null);
    const response = await send({ id: ID, type: "favorite", payload: { vendorId: INVITATION_ID, saved: true } });
    expect(response.status).toBe(401);
    expect(db.favorite.createMany).not.toHaveBeenCalled();
  });

  it("saves queued invitation edits made on top of what the server has", async () => {
    db.invitation.findFirst.mockResolvedValueOnce(stored);
    const draft = { ...base, venueName: "Garden" };
    const response = await send({ id: ID, type: "invitation", payload: { invitationId: INVITATION_ID, draft, base } });
    expect(await response.json()).toEqual({ status: "sent", id: INVITATION_ID });
    expect(db.invitation.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ venueName: "Garden" }) }),
    );
  });

  it("hands back the server's version when the invitation changed elsewhere", async () => {
    db.invitation.findFirst.mockResolvedValueOnce({ ...stored, message: "Changed on the laptop" });
    const draft = { ...base, venueName: "Garden" };
    const response = await send({ id: ID, type: "invitation", payload: { invitationId: INVITATION_ID, draft, base } });
    const answer = await response.json();
    expect(answer.status).toBe("conflict");
    expect(answer.server.message).toBe("Changed on the laptop");
    expect(db.invitation.update).not.toHaveBeenCalled();
  });

  it("lets the device try again later when the database fails", async () => {
    db.rsvp.findUnique.mockRejectedValueOnce(new Error("connection lost"));
    expect((await send(rsvp)).status).toBe(503);
  });
});
