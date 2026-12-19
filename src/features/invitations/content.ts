import { z } from "@/shared/lib/zod";
import { isEventDateInRange } from "@/features/vendor/lead-limits";

// What a couple fills in, shared by the builder in the browser and the actions that save it.

export const INVITATION_TEMPLATES = [
  "classic",
  "minimal",
  "photo",
  "garden",
  "evening",
  "pomegranate",
  "blush",
  "apricot",
] as const;
export const INVITATION_LANGUAGES = ["hy", "ru", "en"] as const;
export type InvitationTemplateName = (typeof INVITATION_TEMPLATES)[number];
export type InvitationLanguage = (typeof INVITATION_LANGUAGES)[number];

export const MAX_DRAFTS = 5;
export const MAX_SCHEDULE_ITEMS = 8;
// Answering for a family, the most one guest can bring, themselves included.
export const MAX_GUESTS = 10;

// Weddings are in Armenia, which has no daylight saving time: every time is entered and shown at +04:00.
export const WEDDING_TIME_ZONE = "Asia/Yerevan";
const WEDDING_UTC_OFFSET = "+04:00";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
// Letters of any script, spaces, hyphens and apostrophes: names, not links or phone numbers.
const NAME = /^[\p{L}][\p{L}\s'’-]*$/u;

// Google and Yandex Maps only, including their short share links: the button opens the maps app,
// so an arbitrary link there could send guests anywhere.
export function isMapUrl(value: string): boolean {
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:") return false;
  const host = url.hostname.replace(/^www\./, "");
  if (host === "maps.app.goo.gl" || host === "maps.google.com") return true;
  if (host === "goo.gl") return url.pathname.startsWith("/maps");
  if (/^google\.[a-z.]+$/.test(host)) return url.pathname.startsWith("/maps");
  if (/^yandex\.(ru|com|am|by|kz|com\.tr)$/.test(host)) return /^\/(maps|navi)(\/|$)/.test(url.pathname);
  return false;
}

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  text(max)
    .optional()
    .transform((value) => value || undefined);

export const invitationContentSchema = z
  .object({
    template: z.enum(INVITATION_TEMPLATES),
    language: z.enum(INVITATION_LANGUAGES),
    partnerOne: text(40).min(1).regex(NAME),
    partnerTwo: text(40).min(1).regex(NAME),
    date: z.iso.date().refine((date) => isEventDateInRange(date)),
    time: z.string().regex(TIME),
    venueName: text(80).min(1),
    venueAddress: optionalText(160),
    mapUrl: optionalText(500).refine((url) => url === undefined || isMapUrl(url)),
    schedule: z.array(z.object({ time: z.string().regex(TIME), title: text(80).min(1) })).max(MAX_SCHEDULE_ITEMS),
    dressCode: optionalText(200),
    message: optionalText(600),
    rsvpDeadline: z.iso
      .date()
      .optional()
      .or(z.literal("").transform(() => undefined)),
  })
  .refine((content) => !content.rsvpDeadline || content.rsvpDeadline <= content.date, { path: ["rsvpDeadline"] });

export type InvitationContent = z.infer<typeof invitationContentSchema>;
export type InvitationField = keyof InvitationContent;

// What the builder starts from and keeps in the browser: every field as the form holds it.
export type InvitationDraft = z.input<typeof invitationContentSchema>;

export const EMPTY_DRAFT: InvitationDraft = {
  template: "classic",
  language: "hy",
  partnerOne: "",
  partnerTwo: "",
  date: "",
  time: "16:00",
  venueName: "",
  venueAddress: "",
  mapUrl: "",
  schedule: [],
  dressCode: "",
  message: "",
  rsvpDeadline: "",
};

// The draft's shape without its rules, for checking drafts that come back from a browser only to be
// compared (the base of an edit, see saveDecision): a stored invitation may no longer pass the rules,
// e.g. once its date is in the past.
export const draftShapeSchema = z.object({
  template: z.string().max(20),
  language: z.string().max(5),
  partnerOne: z.string().max(200),
  partnerTwo: z.string().max(200),
  date: z.string().max(20),
  time: z.string().max(10),
  venueName: z.string().max(400),
  venueAddress: z.string().max(800).optional(),
  mapUrl: z.string().max(2000).optional(),
  schedule: z.array(z.object({ time: z.string().max(10), title: z.string().max(400) })).max(50),
  dressCode: z.string().max(1000).optional(),
  message: z.string().max(3000).optional(),
  rsvpDeadline: z.string().max(20).optional(),
});

export type DraftShape = z.infer<typeof draftShapeSchema>;

// The form as it would show a stored invitation.
export function draftFromInvitation(invitation: {
  template: InvitationTemplateName;
  language: string;
  partnerOne: string;
  partnerTwo: string;
  startsAt: Date;
  venueName: string;
  venueAddress: string | null;
  mapUrl: string | null;
  schedule: unknown;
  dressCode: string | null;
  message: string | null;
  rsvpDeadline: Date | null;
}): InvitationDraft {
  return {
    template: invitation.template,
    language: invitation.language as InvitationLanguage,
    partnerOne: invitation.partnerOne,
    partnerTwo: invitation.partnerTwo,
    ...splitStartsAt(invitation.startsAt),
    venueName: invitation.venueName,
    venueAddress: invitation.venueAddress ?? "",
    mapUrl: invitation.mapUrl ?? "",
    schedule: invitation.schedule as { time: string; title: string }[],
    dressCode: invitation.dressCode ?? "",
    message: invitation.message ?? "",
    rsvpDeadline: invitation.rsvpDeadline?.toISOString().slice(0, 10) ?? "",
  };
}

// Two drafts that save the same invitation, whatever spaces around the text and empty optional fields.
export function sameDraft(a: DraftShape, b: DraftShape): boolean {
  return canonical(a) === canonical(b);
}

function canonical(draft: DraftShape): string {
  const trim = (value: string | undefined) => (value ?? "").trim();
  return JSON.stringify([
    draft.template,
    draft.language,
    trim(draft.partnerOne),
    trim(draft.partnerTwo),
    draft.date,
    draft.time,
    trim(draft.venueName),
    trim(draft.venueAddress),
    trim(draft.mapUrl),
    draft.schedule.map((item) => [item.time, trim(item.title)]),
    trim(draft.dressCode),
    trim(draft.message),
    draft.rsvpDeadline ?? "",
  ]);
}

// What saving `draft`, edited from `base`, does to the invitation as the server has it now. Edits
// overwrite it only if nobody changed it since `base` (another device, another tab, a save that waited
// offline): otherwise the couple chooses, nothing is lost silently. The same edits arriving twice (a
// queued save sent again after its answer got lost) change nothing the second time. Without a base
// (`force`, or a save that does not know one) the last save wins, as before.
export type SaveDecision = "write" | "unchanged" | "conflict";

export function saveDecision(
  server: DraftShape,
  draft: DraftShape,
  base: DraftShape | undefined,
  force = false,
): SaveDecision {
  if (sameDraft(server, draft)) return "unchanged";
  if (force || !base || sameDraft(server, base)) return "write";
  return "conflict";
}

// The fields that failed, so the builder can mark them.
export function invalidFields(draft: InvitationDraft): InvitationField[] {
  const parsed = invitationContentSchema.safeParse(draft);
  return parsed.success ? [] : [...new Set(parsed.error.issues.map((issue) => issue.path[0] as InvitationField))];
}

export function startsAt({ date, time }: Pick<InvitationContent, "date" | "time">): Date {
  return new Date(`${date}T${time}:00${WEDDING_UTC_OFFSET}`);
}

// The date and time back as the form holds them, in Yerevan time.
export function splitStartsAt(value: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WEDDING_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { date: `${part("year")}-${part("month")}-${part("day")}`, time: `${part("hour")}:${part("minute")}` };
}
