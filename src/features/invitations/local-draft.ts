import { EMPTY_DRAFT, type InvitationDraft } from "./content";

// A guest builds the invitation before signing in, so the draft lives in the browser until it is
// saved to an account. Storage can be unavailable (private mode, blocked site data): then the draft
// just lasts as long as the page.
const DRAFT_KEY = "tt_invitation_draft";
// Set when a guest presses "Publish": after signing in, the builder saves and publishes the draft.
const PUBLISH_KEY = "tt_invitation_publish";

export function readLocalDraft(): InvitationDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<InvitationDraft>) } : null;
  } catch {
    return null;
  }
}

export function writeLocalDraft(draft: InvitationDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {}
}

export function clearLocalDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(PUBLISH_KEY);
  } catch {}
}

export function markPublishAfterSignIn(): void {
  try {
    localStorage.setItem(PUBLISH_KEY, "1");
  } catch {}
}

export function wantsPublishAfterSignIn(): boolean {
  try {
    return localStorage.getItem(PUBLISH_KEY) === "1";
  } catch {
    return false;
  }
}

// Edits to a saved invitation, kept as they are typed until they are saved: a reload, a closed tab or
// a lost connection loses nothing. `base` is the invitation as it was when they started, so the
// builder can tell whether it changed elsewhere since (see saveDecision).
const EDIT_PREFIX = "tt_invitation_edit:";

export type LocalEdit = { draft: InvitationDraft; base: InvitationDraft };

export function readLocalEdit(id: string): LocalEdit | null {
  try {
    const raw = localStorage.getItem(EDIT_PREFIX + id);
    const edit = raw ? (JSON.parse(raw) as Partial<LocalEdit>) : null;
    if (!edit?.draft || !edit.base) return null;
    return { draft: { ...EMPTY_DRAFT, ...edit.draft }, base: { ...EMPTY_DRAFT, ...edit.base } };
  } catch {
    return null;
  }
}

export function writeLocalEdit(id: string, edit: LocalEdit): void {
  try {
    localStorage.setItem(EDIT_PREFIX + id, JSON.stringify(edit));
  } catch {}
}

export function clearLocalEdit(id: string): void {
  try {
    localStorage.removeItem(EDIT_PREFIX + id);
  } catch {}
}

// On signing out: the next person at this browser must not find them.
export function clearLocalEdits(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(EDIT_PREFIX)) localStorage.removeItem(key);
  } catch {}
}
