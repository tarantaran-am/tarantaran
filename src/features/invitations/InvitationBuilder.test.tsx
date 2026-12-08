import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import hy from "../../../messages/hy.json";
import ru from "../../../messages/ru.json";
import { EMPTY_DRAFT, type InvitationDraft } from "./content";

// The builder's side of saving without losing work: edits kept in the browser, and the choice it
// offers when the invitation changed elsewhere. The server is stood in for; /api/outbox and the
// actions' own rules have tests of their own.

const actions = vi.hoisted(() => ({
  saveInvitation: vi.fn(),
  publishInvitation: vi.fn(),
  unpublishInvitation: vi.fn(),
}));
vi.mock("./actions", () => actions);
vi.mock("./rsvp-action", () => ({ submitRsvp: vi.fn() }));
vi.mock("./PhotoField", () => ({ PhotoField: () => null }));
vi.mock("next/offline", () => ({ useOffline: () => false }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

const { InvitationBuilder } = await import("./InvitationBuilder");

const ID = "5f0c2a1e-7b3d-4e9f-8a6c-1d2e3f4a5b6c";
const saved = { id: ID, slug: "aram-lilit", isPublished: false, isBlocked: false };
const initial: InvitationDraft = {
  ...EMPTY_DRAFT,
  language: "ru",
  partnerOne: "Арам",
  partnerTwo: "Лилит",
  date: "2027-06-12",
  venueName: "Зал",
};
const t = ru.Invitations;

function renderBuilder() {
  return render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <InvitationBuilder
        initial={initial}
        saved={saved}
        signedIn
        messagesByLanguage={{ hy: hy.Invitation, ru: ru.Invitation, en: en.Invitation }}
      />
    </NextIntlClientProvider>,
  );
}

const venue = () => screen.getByLabelText(t.venueName) as HTMLInputElement;
const leftEdits = () => JSON.parse(localStorage.getItem(`tt_invitation_edit:${ID}`) ?? "null");

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("InvitationBuilder", () => {
  it("keeps unsaved edits in the browser and brings them back", async () => {
    const first = renderBuilder();
    fireEvent.change(venue(), { target: { value: "Сад" } });
    await waitFor(() => expect(leftEdits()?.draft.venueName).toBe("Сад"));
    expect(leftEdits().base.venueName).toBe("Зал");
    first.unmount();

    renderBuilder();
    expect(venue().value).toBe("Сад");
    expect(screen.getByText(t.restored)).toBeInTheDocument();

    fireEvent.click(screen.getByText(t.restoredUndo));
    expect(venue().value).toBe("Зал");
    await waitFor(() => expect(leftEdits()).toBeNull());
  });

  it("asks which version to keep when the invitation changed since the edits were made", () => {
    localStorage.setItem(
      `tt_invitation_edit:${ID}`,
      JSON.stringify({
        draft: { ...initial, venueName: "Сад", partnerOne: "Ара" },
        base: { ...initial, partnerOne: "Ара" },
      }),
    );
    renderBuilder();
    expect(screen.getByText(t.conflict.local)).toBeInTheDocument();
    // Meanwhile the form shows the invitation as it is, and the edits stay until the couple chooses.
    expect(venue().value).toBe("Зал");
    expect(leftEdits()?.draft.venueName).toBe("Сад");

    fireEvent.click(screen.getByText(t.conflict.keepMine));
    expect(venue().value).toBe("Сад");
    expect(screen.queryByText(t.conflict.local)).not.toBeInTheDocument();
  });

  it("saves on top of the version it loaded, and offers both when the server has another", async () => {
    const elsewhere = { ...initial, venueName: "Дворец" };
    actions.saveInvitation.mockResolvedValueOnce({ error: "conflict", server: elsewhere });
    renderBuilder();
    fireEvent.change(venue(), { target: { value: "Сад" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.save })));

    expect(actions.saveInvitation).toHaveBeenCalledWith(ID, { ...initial, venueName: "Сад" }, initial);
    expect(await screen.findByText(t.conflict.server)).toBeInTheDocument();

    // Keeping theirs saves again, now on top of the version they have seen.
    actions.saveInvitation.mockResolvedValueOnce({ id: ID });
    await act(async () => fireEvent.click(screen.getByText(t.conflict.keepMine)));
    expect(actions.saveInvitation).toHaveBeenLastCalledWith(ID, { ...initial, venueName: "Сад" }, elsewhere);
    await waitFor(() => expect(leftEdits()).toBeNull());
  });

  it("takes the server's version when the couple picks it", async () => {
    const elsewhere = { ...initial, venueName: "Дворец" };
    actions.saveInvitation.mockResolvedValueOnce({ error: "conflict", server: elsewhere });
    renderBuilder();
    fireEvent.change(venue(), { target: { value: "Сад" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: t.save })));

    fireEvent.click(await screen.findByText(t.conflict.takeServer));
    expect(venue().value).toBe("Дворец");
    await waitFor(() => expect(leftEdits()).toBeNull());
  });
});
