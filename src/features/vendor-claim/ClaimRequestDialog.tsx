"use client";

import { useActionState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog } from "@base-ui/react/dialog";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Modal, ModalHeader } from "@/shared/components/Modal";
import { cn } from "cn";
import { submitClaimRequest, type ClaimRequestFormState } from "./request-action";
import { CLAIM_REQUEST_MAX_LENGTH, type ClaimRequestField } from "./request-form";

const INITIAL_STATE: ClaimRequestFormState = { status: "idle" };

// "Is this your page?" under the contacts of a page no one owns yet: the vendor leaves a contact and the
// admin, after checking it against the card, sends them the personal link to take the page over.
export function ClaimRequestDialog({ vendorId, vendorName }: { vendorId: string; vendorName: string }) {
  const t = useTranslations("ClaimRequest");

  return (
    <Modal
      closeLabel={t("close")}
      trigger={
        <button
          type="button"
          className="self-start text-xs text-muted-foreground underline decoration-foreground/25 underline-offset-4 transition-colors hover:text-foreground"
        >
          {t("open")}
        </button>
      }
    >
      <ClaimRequestForm vendorId={vendorId} vendorName={vendorName} />
    </Modal>
  );
}

function ClaimRequestForm({ vendorId, vendorName }: { vendorId: string; vendorName: string }) {
  const t = useTranslations("ClaimRequest");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(submitClaimRequest.bind(null, vendorId, locale), INITIAL_STATE);

  if (state.status === "success" || state.status === "unavailable") {
    const done = state.status === "success";
    return (
      <div className="pr-6">
        <Dialog.Title className="mb-3 font-serif text-2xl text-foreground">
          {done ? t("submitted.title") : t("unavailable.title")}
        </Dialog.Title>
        <Dialog.Description className="mb-8 text-sm leading-relaxed text-muted-foreground">
          {done ? t("submitted.desc") : t("unavailable.desc")}
        </Dialog.Description>
        <Dialog.Close autoFocus className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          {t("close")}
        </Dialog.Close>
      </div>
    );
  }

  const values = "values" in state ? state.values : undefined;
  const invalid = (field: ClaimRequestField) => state.status === "invalid" && state.invalid.includes(field);

  return (
    // Base UI inputs don't accept a new defaultValue, so the form remounts with the returned values instead.
    <form key={JSON.stringify(values ?? {})} action={formAction} className="flex flex-col gap-5">
      <ModalHeader title={t("title")} description={vendorName} />

      <ul className="-mt-1 flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed text-muted-foreground">
        <li>{t("benefits.edit")}</li>
        <li>{t("benefits.stats")}</li>
        <li>{t("benefits.badge")}</li>
      </ul>

      <Field label={t("name")} htmlFor="claim-name" error={invalid("name") ? t("errors.name") : undefined}>
        <Input
          id="claim-name"
          name="name"
          required
          maxLength={CLAIM_REQUEST_MAX_LENGTH.name}
          autoComplete="name"
          defaultValue={values?.name ?? ""}
          aria-invalid={invalid("name") || undefined}
          aria-describedby={invalid("name") ? "claim-name-error" : undefined}
        />
      </Field>

      <Field label={t("contact")} htmlFor="claim-contact" error={invalid("contact") ? t("errors.contact") : undefined}>
        <Input
          id="claim-contact"
          name="contact"
          required
          minLength={3}
          maxLength={CLAIM_REQUEST_MAX_LENGTH.contact}
          placeholder={t("contactPlaceholder")}
          defaultValue={values?.contact ?? ""}
          aria-invalid={invalid("contact") || undefined}
          aria-describedby={invalid("contact") ? "claim-contact-error" : undefined}
        />
      </Field>

      {/* Honeypot for bots; see submitClaimRequest. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {(state.status === "error" || state.status === "limited") && (
        <p role="alert" className="text-sm text-destructive">
          {state.status === "limited" ? t("errors.tooMany") : t("errors.generic")}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>

      <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">{t("howWeCheck")}</p>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm text-foreground">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
