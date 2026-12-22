"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Plus, X } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { OfflineNote } from "@/shared/components/OfflineNote";
import { useIsOffline } from "@/shared/lib/offline-state";
import {
  discardOp,
  enqueue,
  getOutbox,
  isOutboxReady,
  refreshOutbox,
  retryOp,
  subscribeOutbox,
} from "@/shared/lib/outbox";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { DateInput } from "@/shared/components/ui/date-input";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "cn";
import { publishInvitation, saveInvitation, unpublishInvitation } from "./actions";
import {
  INVITATION_LANGUAGES,
  INVITATION_TEMPLATES,
  MAX_SCHEDULE_ITEMS,
  invalidFields,
  sameDraft,
  type InvitationDraft,
  type InvitationField,
  type InvitationTemplateName,
} from "./content";
import { AfterPublish } from "./AfterPublish";
import { InvitationPage } from "./InvitationPage";
import {
  clearLocalDraft,
  clearLocalEdit,
  markPublishAfterSignIn,
  readLocalDraft,
  readLocalEdit,
  wantsPublishAfterSignIn,
  writeLocalDraft,
  writeLocalEdit,
  type LocalEdit,
} from "./local-draft";
import { PhotoField } from "./PhotoField";
import { PublishedPanel } from "./PublishedPanel";
import { slugFromNames } from "./slug";
import { RsvpForm } from "./RsvpForm";
import { THEMES } from "./themes";
import type { InvitationMessages } from "./translator";
import { viewFromDraft } from "./view";

const LANGUAGE_NAMES = { hy: "Հայերեն", ru: "Русский", en: "English" } as const;

// A saved invitation, when editing one; absent for a new one.
export type SavedInvitation = { id: string; slug: string | null; isPublished: boolean; isBlocked: boolean };

type Props = {
  initial: InvitationDraft;
  saved?: SavedInvitation;
  photoUrl?: string;
  signedIn: boolean;
  messagesByLanguage: Record<(typeof INVITATION_LANGUAGES)[number], InvitationMessages>;
  /** Picked on a template page: it wins over the template of a draft kept in the browser. */
  requestedTemplate?: InvitationTemplateName;
};

const subscribeNothing = () => () => {};

// What a queued save carries to /api/outbox.
type QueuedSave = { invitationId: string; draft: InvitationDraft; base: InvitationDraft };

// A new invitation starts from the browser's draft, which only exists in the browser: render once
// mounted rather than hydrate a form the server filled differently. So do the unsaved edits of a saved
// one, kept in the browser as they are typed.
export function InvitationBuilder(props: Props) {
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  if (!mounted) return <div className="min-h-[80svh]" />;
  if (props.saved) return <Builder {...props} localEdit={readLocalEdit(props.saved.id)} />;
  const localDraft = readLocalDraft();
  const initial =
    localDraft && props.requestedTemplate ? { ...localDraft, template: props.requestedTemplate } : localDraft;
  return <Builder {...props} initial={initial ?? props.initial} />;
}

// The couple's edits and the invitation as saved elsewhere since they started: they pick one. From the
// browser's leftover edits on opening ("local"), from a save the server turned down ("save"), or from a
// save that waited offline and found the invitation changed when it got through ("queue").
type Conflict = { source: "local" | "save" | "queue"; mine: InvitationDraft; server: InvitationDraft; opId?: string };

type Message = "saved" | "queued" | "invalid" | "limit" | "blocked" | "missing" | "error";

function Builder({
  initial,
  saved,
  photoUrl: initialPhoto,
  signedIn,
  messagesByLanguage,
  localEdit,
}: Props & { localEdit?: LocalEdit | null }) {
  const t = useTranslations("Invitations");
  const router = useRouter();
  // Edits left from an earlier visit: back in the form if the invitation is still as they started
  // from, a choice if it changed since.
  const leftover = localEdit && !sameDraft(localEdit.draft, initial) ? localEdit : null;
  const restorable = leftover !== null && sameDraft(leftover.base, initial);
  const [draft, setDraft] = useState(restorable ? leftover.draft : initial);
  // The invitation as the server has it, as far as this page knows: what edits are made on top of.
  const [serverDraft, setServerDraft] = useState(initial);
  const [restored, setRestored] = useState(restorable);
  const [conflict, setConflict] = useState<Conflict | null>(
    leftover && !restorable ? { source: "local", mine: leftover.draft, server: initial } : null,
  );
  const [photoUrl, setPhotoUrl] = useState(initialPhoto);
  const [invalid, setInvalid] = useState<InvitationField[]>([]);
  const [message, setMessage] = useState<Message | null>(null);
  const [liveSlug, setLiveSlug] = useState(saved?.isPublished ? saved.slug : null);
  const [tab, setTab] = useState<"editor" | "preview">("editor");
  const [pending, startTransition] = useTransition();
  const offline = useIsOffline();

  // A guest's draft is kept in the browser as they type; a saved invitation's edits too, until saved.
  // Not while leftover edits wait for the couple's choice: the form shows the other version meanwhile.
  useEffect(() => {
    if (!saved) writeLocalDraft(draft);
    else if (conflict?.source === "local") return;
    else if (sameDraft(draft, serverDraft)) clearLocalEdit(saved.id);
    else writeLocalEdit(saved.id, { draft, base: serverDraft });
  }, [draft, serverDraft, saved, conflict]);

  // What became of a save that waited for the connection (src/shared/lib/outbox.ts), also one queued
  // on an earlier visit.
  const onQueueChange = useEffectEvent(() => {
    if (!saved) return;
    for (const op of getOutbox()) {
      if (op.type !== "invitation") continue;
      const { invitationId, draft: sent } = op.payload as QueuedSave;
      if (invitationId !== saved.id) continue;
      if (op.status === "pending" || op.status === "auth") {
        setMessage("queued");
        setConflict((current) => (current?.opId === op.id ? null : current));
        continue;
      }
      if (op.status === "conflict") {
        setConflict({ source: "queue", opId: op.id, mine: sent, server: op.result?.server as InvitationDraft });
        continue;
      }
      if (op.status === "sent") {
        setServerDraft(sent);
        setMessage("saved");
      } else if (op.status === "rejected" && op.result?.status === "invalid") {
        setInvalid((op.result.invalid as InvitationField[] | undefined) ?? []);
        setMessage("invalid");
      } else {
        setMessage(op.result?.status === "missing" ? "missing" : "error");
      }
      void discardOp(op.id);
    }
  });
  useEffect(() => {
    const unsubscribe = subscribeOutbox(onQueueChange);
    void refreshOutbox();
    return unsubscribe;
  }, []);

  const set = <K extends keyof InvitationDraft>(key: K, value: InvitationDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setMessage(null);
    setRestored(false);
  };

  async function save(base?: InvitationDraft): Promise<string | null> {
    const sent = draft;
    const result = await saveInvitation(saved?.id ?? null, sent, saved ? (base ?? serverDraft) : undefined);
    if ("error" in result) {
      if (result.error === "conflict") {
        setConflict({ source: "save", mine: sent, server: result.server });
        return null;
      }
      setInvalid(result.error === "invalid" ? result.invalid : []);
      setMessage(result.error);
      return null;
    }
    setInvalid([]);
    if (saved) setServerDraft(sent);
    return result.id;
  }

  // Saves now, or, without a connection, hands the save to the send queue: it goes once the connection
  // is back, also if the page is closed by then. `base` overrides what the edits count as made on top of.
  function handleSave(base?: InvitationDraft) {
    setRestored(false);
    if (saved && offline && isOutboxReady()) {
      const bad = invalidFields(draft);
      setInvalid(bad);
      if (bad.length > 0) {
        setMessage("invalid");
        return;
      }
      const payload: QueuedSave = { invitationId: saved.id, draft, base: base ?? serverDraft };
      void enqueue({ id: crypto.randomUUID(), type: "invitation", key: `invitation:${saved.id}`, payload }).then((ok) =>
        setMessage(ok ? "queued" : "error"),
      );
      return;
    }
    startTransition(async () => {
      const id = await save(base);
      if (!id) return;
      setMessage("saved");
      if (!saved) {
        clearLocalDraft();
        router.replace(`/invitations/${id}`);
      }
    });
  }

  function keepMine(choice: Conflict) {
    setConflict(null);
    setDraft(choice.mine);
    setServerDraft(choice.server);
    // Their edits on top of the version they have now seen; sent again unless they only came back.
    if (choice.opId) void retryOp(choice.opId, { draft: choice.mine, base: choice.server });
    else if (choice.source === "save") handleSave(choice.server);
  }

  function takeServer(choice: Conflict) {
    setConflict(null);
    setDraft(choice.server);
    setServerDraft(choice.server);
    setMessage(null);
    if (saved) clearLocalEdit(saved.id);
    if (choice.opId) void discardOp(choice.opId);
  }

  function handlePublish() {
    if (!signedIn) {
      // Check the form before sending them off to sign in, not after they come back.
      const bad = invalidFields(draft);
      if (bad.length > 0) {
        setInvalid(bad);
        setMessage("invalid");
        return;
      }
      markPublishAfterSignIn();
      router.push("/login");
      return;
    }
    startTransition(async () => {
      const id = await save();
      if (!id) return;
      const result = await publishInvitation(id);
      if ("error" in result) {
        setMessage(result.error);
        return;
      }
      if (saved) {
        setLiveSlug(result.slug);
        return;
      }
      clearLocalDraft();
      router.replace(`/invitations/${id}`);
    });
  }

  // Back from signing in with a guest draft: finish what "Publish" started, once.
  const autoPublished = useRef(false);
  const publishAfterSignIn = useEffectEvent(() => {
    if (autoPublished.current || saved || !signedIn || !wantsPublishAfterSignIn()) return;
    autoPublished.current = true;
    handlePublish();
  });
  useEffect(() => publishAfterSignIn(), []);

  function handleUnpublish() {
    if (!saved) return;
    startTransition(async () => {
      await unpublishInvitation(saved.id);
      setLiveSlug(null);
    });
  }

  const view = viewFromDraft(draft, photoUrl, {
    partnerOne: t("placeholders.partnerOne"),
    partnerTwo: t("placeholders.partnerTwo"),
    venueName: t("placeholders.venueName"),
  });
  const messages = messagesByLanguage[draft.language];
  const isInvalid = (field: InvitationField) => invalid.includes(field) || undefined;
  const liveUrl = liveSlug ? `${window.location.origin}/i/${liveSlug}` : null;

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16">
      <div className="flex rounded-full bg-muted p-1 lg:hidden">
        {(["editor", "preview"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={cn(
              "h-9 flex-1 rounded-full text-sm transition-colors",
              tab === value ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {t(value)}
          </button>
        ))}
      </div>

      <div className={cn("flex flex-col gap-6", tab === "preview" && "hidden lg:flex")}>
        {liveUrl && <PublishedPanel url={liveUrl} />}

        <Group title={t("design")}>
          <Field label={t("template")}>
            <div className="grid grid-cols-2 gap-2">
              {INVITATION_TEMPLATES.map((template) => (
                <button
                  key={template}
                  type="button"
                  onClick={() => set("template", template)}
                  aria-pressed={draft.template === template}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl border px-3 py-3 text-left text-[13px] leading-tight transition-colors",
                    draft.template === template
                      ? "border-foreground bg-muted/60 font-medium text-foreground"
                      : "border-border text-muted-foreground hover:border-foreground/30",
                  )}
                >
                  <TemplateSwatch template={template} />
                  {t(`templates.${template}`)}
                </button>
              ))}
            </div>
          </Field>
          <Field label={t("language")}>
            <div className="grid grid-cols-3 gap-2">
              {INVITATION_LANGUAGES.map((language) => (
                <button
                  key={language}
                  type="button"
                  onClick={() => set("language", language)}
                  aria-pressed={draft.language === language}
                  className={cn(
                    "rounded-2xl border px-3 py-3 text-[13px] transition-colors",
                    draft.language === language
                      ? "border-foreground bg-muted/60 font-medium text-foreground"
                      : "border-border text-muted-foreground hover:border-foreground/30",
                  )}
                >
                  {LANGUAGE_NAMES[language]}
                </button>
              ))}
            </div>
          </Field>
        </Group>

        <Group title={t("couple")}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t("partnerOne")}>
              <Input
                value={draft.partnerOne}
                maxLength={40}
                placeholder={t("placeholders.partnerOne")}
                aria-invalid={isInvalid("partnerOne")}
                onChange={(event) => set("partnerOne", event.target.value)}
              />
            </Field>
            <Field label={t("partnerTwo")}>
              <Input
                value={draft.partnerTwo}
                maxLength={40}
                placeholder={t("placeholders.partnerTwo")}
                aria-invalid={isInvalid("partnerTwo")}
                onChange={(event) => set("partnerTwo", event.target.value)}
              />
            </Field>
          </div>
        </Group>

        <Group title={t("when")}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Field label={t("date")}>
              <DateInput
                value={draft.date}
                aria-invalid={isInvalid("date")}
                onChange={(event) => set("date", event.target.value)}
              />
            </Field>
            <Field label={t("time")}>
              <Input
                type="time"
                value={draft.time}
                aria-invalid={isInvalid("time")}
                onChange={(event) => set("time", event.target.value)}
              />
            </Field>
          </div>
        </Group>

        <Group title={t("venue")}>
          <Field label={t("venueName")}>
            <Input
              value={draft.venueName}
              maxLength={80}
              aria-invalid={isInvalid("venueName")}
              onChange={(event) => set("venueName", event.target.value)}
            />
          </Field>
          <Field label={t("venueAddress")}>
            <Input
              value={draft.venueAddress ?? ""}
              maxLength={160}
              aria-invalid={isInvalid("venueAddress")}
              onChange={(event) => set("venueAddress", event.target.value)}
            />
          </Field>
          <Field label={t("mapUrl")} hint={t("mapHint")}>
            <Input
              type="url"
              inputMode="url"
              value={draft.mapUrl ?? ""}
              placeholder="https://maps.app.goo.gl/…"
              aria-invalid={isInvalid("mapUrl")}
              onChange={(event) => set("mapUrl", event.target.value)}
            />
          </Field>
        </Group>

        <Group title={t("photo")}>
          {saved ? (
            <PhotoField invitationId={saved.id} photoUrl={photoUrl} onChange={setPhotoUrl} />
          ) : (
            <p className="text-sm text-muted-foreground">{signedIn ? t("photoSaveFirst") : t("photoSignIn")}</p>
          )}
        </Group>

        <Group title={t("message")}>
          <Textarea
            rows={4}
            maxLength={600}
            className="min-h-28 px-4 py-3"
            value={draft.message ?? ""}
            placeholder={t("messagePlaceholder")}
            aria-label={t("message")}
            aria-invalid={isInvalid("message")}
            onChange={(event) => set("message", event.target.value)}
          />
        </Group>

        <Group title={t("schedule")}>
          {draft.schedule.map((item, index) => (
            <div key={index} className="flex gap-2">
              <Input
                type="time"
                value={item.time}
                className="w-28 shrink-0"
                aria-label={t("time")}
                onChange={(event) =>
                  set(
                    "schedule",
                    draft.schedule.map((entry, i) => (i === index ? { ...entry, time: event.target.value } : entry)),
                  )
                }
              />
              <Input
                value={item.title}
                maxLength={80}
                placeholder={t("itemPlaceholder")}
                aria-label={t("itemLabel")}
                aria-invalid={isInvalid("schedule")}
                onChange={(event) =>
                  set(
                    "schedule",
                    draft.schedule.map((entry, i) => (i === index ? { ...entry, title: event.target.value } : entry)),
                  )
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("removeItem")}
                onClick={() =>
                  set(
                    "schedule",
                    draft.schedule.filter((_, i) => i !== index),
                  )
                }
              >
                <X />
              </Button>
            </div>
          ))}
          {draft.schedule.length < MAX_SCHEDULE_ITEMS && (
            <Button
              type="button"
              variant="outline"
              className="gap-1.5 self-start"
              onClick={() => set("schedule", [...draft.schedule, { time: draft.time || "16:00", title: "" }])}
            >
              <Plus />
              {t("addItem")}
            </Button>
          )}
        </Group>

        <Group title={t("dressCode")}>
          <Input
            value={draft.dressCode ?? ""}
            maxLength={200}
            aria-label={t("dressCode")}
            aria-invalid={isInvalid("dressCode")}
            onChange={(event) => set("dressCode", event.target.value)}
          />
        </Group>

        <Group title={t("rsvpDeadline")}>
          <Field hint={t("rsvpDeadlineHint")}>
            <DateInput
              value={draft.rsvpDeadline ?? ""}
              className="max-w-48"
              aria-label={t("rsvpDeadline")}
              aria-invalid={isInvalid("rsvpDeadline")}
              onChange={(event) => set("rsvpDeadline", event.target.value)}
            />
          </Field>
        </Group>

        {!liveSlug && (
          <AfterPublish
            url={`${window.location.host}/i/${
              saved?.slug ??
              slugFromNames(
                draft.partnerOne.trim() || t("placeholders.partnerOne"),
                draft.partnerTwo.trim() || t("placeholders.partnerTwo"),
              )
            }`}
          />
        )}

        <div className="sticky bottom-0 -mx-6 flex flex-col gap-3 border-t border-border bg-background/95 px-6 py-4 backdrop-blur md:mx-0 md:rounded-[20px] md:border">
          {conflict && (
            <div role="alert" className="flex flex-col gap-3 rounded-2xl bg-muted/60 p-4 text-sm">
              <p className="text-foreground">{t(conflict.source === "local" ? "conflict.local" : "conflict.server")}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => keepMine(conflict)}>
                  {t("conflict.keepMine")}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => takeServer(conflict)}>
                  {t("conflict.takeServer")}
                </Button>
              </div>
            </div>
          )}
          {restored && (
            <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span>{t("restored")}</span>
              <button
                type="button"
                onClick={() => takeServer({ source: "local", mine: draft, server: serverDraft })}
                className="underline underline-offset-4"
              >
                {t("restoredUndo")}
              </button>
            </div>
          )}
          {message === "queued" ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("queued")}
            </p>
          ) : (
            message &&
            message !== "saved" && (
              <p role="alert" className="text-sm text-destructive">
                {t(`errors.${message}`)}
              </p>
            )
          )}
          {!signedIn && <p className="text-[13px] text-muted-foreground">{t("signInToPublish")}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {signedIn && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                // A new invitation can only be created online; until then it lives in this browser.
                disabled={pending || (!saved && offline)}
                onClick={() => handleSave()}
              >
                {pending ? t("saving") : message === "saved" ? t("saved") : t("save")}
              </Button>
            )}
            {liveSlug ? (
              <Button type="button" variant="ghost" size="lg" disabled={pending || offline} onClick={handleUnpublish}>
                {t("unpublish")}
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                disabled={pending || saved?.isBlocked || (signedIn && offline)}
                onClick={handlePublish}
              >
                {pending ? t("publishing") : signedIn ? t("publish") : t("signInAndPublish")}
              </Button>
            )}
            {saved && (
              <Link
                href={`/invitations/${saved.id}/guests`}
                className={buttonVariants({ variant: "ghost", size: "lg" })}
              >
                {t("guests")}
              </Link>
            )}
          </div>
          {!saved && <p className="text-xs text-muted-foreground">{t("localSaved")}</p>}
          {signedIn && <OfflineNote>{t(saved ? "offlineSaved" : "offlineNew")}</OfflineNote>}
        </div>
      </div>

      <div className={cn("lg:sticky lg:top-[100px] lg:self-start", tab === "editor" && "hidden lg:block")}>
        <div className="mx-auto h-[760px] max-h-[80svh] w-full max-w-[400px] overflow-y-auto rounded-[40px] border-[10px] border-foreground/90 bg-background shadow-xl">
          <InvitationPage
            view={view}
            messages={messages}
            isPast={false}
            screenHeight="min(740px, 80svh - 20px)"
            embedded
            rsvp={<RsvpForm slug={null} view={view} messages={messages} theme={THEMES[view.template]} />}
            footer={null}
          />
        </div>
      </div>
    </div>
  );
}

// The template's paper with a dot of its accent, so the picker shows colours before the preview does.
function TemplateSwatch({ template }: { template: InvitationTemplateName }) {
  const { page, accent } = THEMES[template].cover ?? THEMES[template].colors;
  return (
    <span
      aria-hidden="true"
      className="flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-foreground/15"
      style={{ backgroundColor: page }}
    >
      <span className="size-2.5 rounded-full" style={{ backgroundColor: accent }} />
    </span>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-[20px] border border-border p-5 md:p-6">
      <h2 className="text-[15px] font-medium text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      {label && <span className="text-sm text-foreground">{label}</span>}
      {children}
      {hint && <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  );
}
