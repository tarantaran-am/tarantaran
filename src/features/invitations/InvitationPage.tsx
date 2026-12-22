import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { MapPin } from "lucide-react";
import { cn } from "cn";
import { Countdown } from "./Countdown";
import { THEMES, type InvitationTheme } from "./themes";
import { invitationTranslator, type InvitationMessages, type InvitationTranslator } from "./translator";
import { WEDDING_TIME_ZONE } from "./content";
import { formatWeddingDate, type InvitationView } from "./view";

// One invitation page for every template: the public page renders it, and so does the builder's
// live preview. `rsvp` and `footer` are slots, because the public page answers for real and the
// preview only shows what guests will see. `screenHeight` is the height of one screen: the viewport
// on the public page, the phone frame in the builder.
export function InvitationPage({
  view,
  messages,
  isPast,
  rsvp,
  footer,
  screenHeight = "100svh",
  embedded = false,
}: {
  view: InvitationView;
  messages: InvitationMessages;
  isPast: boolean;
  rsvp: ReactNode;
  footer: ReactNode;
  screenHeight?: string;
  // Shown inside a page that has its own <h1>: the couple's names are then plain text.
  embedded?: boolean;
}) {
  const theme = THEMES[view.template];
  const t = invitationTranslator(view.language, messages);
  const when = formatWeddingDate(view.startsAt, view.language);

  return (
    <article
      lang={view.language}
      className={cn("@container min-h-full", theme.page)}
      style={{ "--screen": screenHeight } as CSSProperties}
    >
      <Hero view={view} theme={theme} t={t} date={when.date} heading={embedded ? "p" : "h1"} />

      <div className="mx-auto flex max-w-md flex-col gap-16 px-6 py-16">
        {view.message && (
          <p className={cn("text-center font-serif text-[1.15rem] leading-relaxed whitespace-pre-line italic")}>
            {view.message}
          </p>
        )}

        <Section title={t("when")} theme={theme}>
          <div className={cn("rounded-3xl p-6 text-center", theme.card)}>
            <p className="font-serif text-[1.618rem] leading-tight">{when.date}</p>
            <p className={cn("mt-1 text-sm capitalize", theme.muted)}>
              {when.weekday}, {when.time}
            </p>
            <div className={cn("mx-auto my-5 w-12 border-t", theme.line)} />
            <p className="text-[15px] font-medium">{view.venueName}</p>
            {view.venueAddress && <p className={cn("mt-1 text-sm", theme.muted)}>{view.venueAddress}</p>}
            {view.mapUrl && (
              <a
                href={view.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "mt-5 inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors",
                  theme.button,
                )}
              >
                <MapPin className="size-4" />
                {t("directions")}
              </a>
            )}
          </div>
        </Section>

        {isPast ? (
          <p className="text-center font-serif text-[1.618rem] leading-snug">{t("past")}</p>
        ) : (
          <Countdown startsAt={view.startsAt} language={view.language} messages={messages} theme={theme} />
        )}

        {view.schedule.length > 0 && (
          <Section title={t("schedule")} theme={theme}>
            <ol className={cn("border-l", theme.line)}>
              {view.schedule.map((item, index) => (
                <li key={index} className="relative pb-6 pl-6 last:pb-0">
                  <span
                    className={cn("absolute top-1.5 -left-[5px] size-[9px] rounded-full bg-current", theme.accent)}
                  />
                  <p className={cn("text-sm tabular-nums", theme.muted)}>{item.time}</p>
                  <p className="mt-0.5 text-[15px]">{item.title}</p>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {view.dressCode && (
          <Section title={t("dressCode")} theme={theme}>
            <p className="text-center text-[15px] leading-relaxed whitespace-pre-line">{view.dressCode}</p>
          </Section>
        )}

        {!isPast && rsvp}
      </div>

      <footer className={cn("flex flex-col items-center gap-5 border-t px-6 py-10 text-center", theme.line)}>
        {footer && <div className={cn("text-xs", theme.muted)}>{footer}</div>}
        <MadeWith language={view.language} theme={theme} t={t} />
      </footer>
    </article>
  );
}

// Every invitation is seen by a whole wedding's guests, many of them planning their own: the brand
// and a way to make one close every page, the builder's preview included, so the couple sees it too.
function MadeWith({
  language,
  theme,
  t,
}: {
  language: InvitationView["language"];
  theme: InvitationTheme;
  t: InvitationTranslator;
}) {
  const href = `/${language}/invitations/new?utm_source=invitation&utm_medium=referral&utm_campaign=made_with`;
  return (
    <div className="flex flex-col items-center gap-3">
      <p className={cn("text-xs", theme.muted)}>{t("madeWith")}</p>
      <a
        href={href}
        className={cn(
          "inline-flex h-10 items-center rounded-full border px-5 text-[13px] font-medium transition-opacity hover:opacity-70",
          theme.line,
        )}
      >
        {t("makeYours")}
      </a>
    </div>
  );
}

function Section({ title, theme, children }: { title: string; theme: InvitationTheme; children: ReactNode }) {
  return (
    <section>
      <h2 className={cn("mb-6 text-center", theme.heading)}>{title}</h2>
      {children}
    </section>
  );
}

type HeadingTag = "h1" | "p";

function Names({
  view,
  t,
  heading: Heading,
  className,
}: {
  view: InvitationView;
  t: InvitationTranslator;
  heading: HeadingTag;
  className?: string;
}) {
  return (
    <Heading className={className}>
      <span className="block">{view.partnerOne}</span>
      <span className="my-1 block text-[0.45em] italic opacity-70">{t("and")}</span>
      <span className="block">{view.partnerTwo}</span>
    </Heading>
  );
}

function Photo({ url, className, sizes }: { url: string; className: string; sizes: string }) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      <Image src={url} alt="" fill sizes={sizes} className="object-cover" loading="eager" fetchPriority="high" />
    </div>
  );
}

type HeroProps = {
  view: InvitationView;
  theme: InvitationTheme;
  t: InvitationTranslator;
  date: string;
  heading: HeadingTag;
};

// The first screen is what tells the templates apart; everything below it is shared.
function Hero(props: HeroProps) {
  switch (props.view.template) {
    case "classic":
      return <ClassicHero {...props} />;
    case "minimal":
      return <MinimalHero {...props} />;
    case "photo":
      return <PhotoHero {...props} />;
    case "garden":
      return <GardenHero {...props} />;
    case "evening":
      return <EveningHero {...props} />;
    case "pomegranate":
      return <PomegranateHero {...props} />;
    case "blush":
      return <BlushHero {...props} />;
    case "apricot":
      return <ApricotHero {...props} />;
  }
}

function ClassicHero({ view, theme, t, date, heading }: HeroProps) {
  return (
    <header className="flex min-h-[var(--screen)] flex-col items-center justify-center px-6 py-16 text-center">
      <p className={cn("text-[11px] tracking-[0.3em] uppercase", theme.muted)}>{t("invite")}</p>
      {view.photoUrl && (
        <Photo url={view.photoUrl} sizes="280px" className="mt-10 aspect-[3/4] w-56 rounded-t-full shadow-sm" />
      )}
      <Names view={view} t={t} heading={heading} className="mt-10 font-serif text-[3rem] leading-[1.05]" />
      <p className={cn("mt-8 font-serif text-lg", theme.accent)}>{date}</p>
    </header>
  );
}

function MinimalHero({ view, theme, t, heading: Heading }: HeroProps) {
  // The date as numbers is the centrepiece: 12 · 06 · 2027.
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yerevan" })
    .format(new Date(view.startsAt))
    .split("-");
  return (
    <header className="flex min-h-[var(--screen)] flex-col justify-center px-6 py-16">
      <div className="mx-auto w-full max-w-md">
        <p className={cn("text-[11px] tracking-[0.3em] uppercase", theme.muted)}>{t("invite")}</p>
        <p className="mt-10 font-sans text-[clamp(2.2rem,10.5cqw,3.4rem)] leading-none font-extralight whitespace-nowrap tabular-nums">
          {day}
          <span className={theme.muted}> · </span>
          {month}
          <span className={theme.muted}> · </span>
          {year}
        </p>
        <div className={cn("my-10 border-t", theme.line)} />
        <Heading className="font-sans text-[1.35rem] font-light tracking-[0.18em] uppercase">
          {view.partnerOne} <span className={theme.muted}>&amp;</span> {view.partnerTwo}
        </Heading>
        {view.photoUrl && <Photo url={view.photoUrl} sizes="448px" className="mt-10 aspect-[4/5] w-full grayscale" />}
      </div>
    </header>
  );
}

function PhotoHero({ view, t, date, heading }: HeroProps) {
  return (
    <header className="relative flex min-h-[var(--screen)] flex-col justify-end overflow-hidden bg-[#2b2320] text-white">
      {view.photoUrl && (
        <Image
          src={view.photoUrl}
          alt=""
          fill
          sizes="100vw"
          className="object-cover"
          loading="eager"
          fetchPriority="high"
        />
      )}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/10" />
      <div className="relative mx-auto w-full max-w-md px-6 pb-16">
        <p className="text-[11px] tracking-[0.3em] uppercase opacity-80">{t("invite")}</p>
        <Names view={view} t={t} heading={heading} className="mt-6 font-serif text-[3.2rem] leading-[1.02]" />
        <p className="mt-6 font-serif text-lg opacity-90">{date}</p>
      </div>
    </header>
  );
}

// An arch of two thin lines, a sprig of leaves above the names and below the date.
function GardenHero({ view, theme, t, date, heading }: HeroProps) {
  return (
    <header className="flex min-h-[var(--screen)] flex-col items-center justify-center px-6 py-16 text-center">
      <div
        className={cn(
          "relative flex w-full max-w-[21rem] flex-col items-center rounded-t-full border px-7 pt-24 pb-12",
          theme.line,
        )}
      >
        <div
          aria-hidden="true"
          className={cn("pointer-events-none absolute inset-2 rounded-t-full border", theme.line)}
        />
        <Sprig className={cn("w-28", theme.accent)} />
        <p className={cn("mt-6 text-[11px] tracking-[0.3em] uppercase", theme.muted)}>{t("invite")}</p>
        {view.photoUrl && <Photo url={view.photoUrl} sizes="176px" className="mt-8 aspect-square w-44 rounded-full" />}
        <Names
          view={view}
          t={t}
          heading={heading}
          className="mt-8 font-serif text-[2.6rem] leading-[1.05] text-balance"
        />
        <p className={cn("mt-8 font-serif text-lg", theme.accent)}>{date}</p>
        <Sprig className={cn("mt-8 w-20 rotate-180", theme.accent)} />
      </div>
    </header>
  );
}

// Night blue, a double gold frame like an engraved card.
function EveningHero({ view, theme, t, date, heading }: HeroProps) {
  return (
    <header className="relative flex min-h-[var(--screen)] flex-col items-center justify-center px-12 py-20 text-center">
      <div
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-4 border border-current opacity-50", theme.accent)}
      />
      <div
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-6 border border-current opacity-25", theme.accent)}
      />
      <p className={cn("text-[11px] tracking-[0.3em] uppercase", theme.accent)}>{t("invite")}</p>
      {view.photoUrl && (
        <Photo
          url={view.photoUrl}
          sizes="176px"
          className="mt-10 aspect-square w-44 rounded-full ring-1 ring-[#c9a96e]/60 ring-offset-[6px] ring-offset-[#151a2c]"
        />
      )}
      <Names
        view={view}
        t={t}
        heading={heading}
        className="mt-10 font-serif text-[2.8rem] leading-[1.05] text-balance"
      />
      <div className={cn("mt-8 flex items-center gap-3", theme.accent)}>
        <span aria-hidden="true" className="h-px w-8 bg-current opacity-60" />
        <p className="font-serif text-lg">{date}</p>
        <span aria-hidden="true" className="h-px w-8 bg-current opacity-60" />
      </div>
    </header>
  );
}

// A pomegranate-red first screen with an Armenian rosette, cream text and a framed photo.
function PomegranateHero({ view, t, date, heading }: HeroProps) {
  return (
    <header className="relative flex min-h-[var(--screen)] flex-col items-center justify-center overflow-hidden bg-[#6e1a26] px-6 py-16 text-center text-[#fbf0e4]">
      <Rosette className="pointer-events-none absolute -top-20 -right-20 w-72 text-[#e8c79c] opacity-10" />
      <Rosette className="pointer-events-none absolute -bottom-24 -left-24 w-72 text-[#e8c79c] opacity-10" />
      <Rosette className="relative w-14 text-[#e8c79c]" />
      <p className="relative mt-8 text-[11px] tracking-[0.3em] uppercase opacity-80">{t("invite")}</p>
      {view.photoUrl && (
        <Photo
          url={view.photoUrl}
          sizes="208px"
          className="mt-10 aspect-[4/5] w-52 rounded-[1.5rem] border-[6px] border-[#fbf0e4]/90 shadow-lg"
        />
      )}
      <Names
        view={view}
        t={t}
        heading={heading}
        className="relative mt-10 font-serif text-[3rem] leading-[1.05] text-balance"
      />
      <p className="relative mt-6 font-serif text-lg text-[#e8c79c]">{date}</p>
    </header>
  );
}

// Powder pink, italic names over a large soft ampersand, an oval photo.
function BlushHero({ view, theme, t, date, heading }: HeroProps) {
  return (
    <header className="relative flex min-h-[var(--screen)] flex-col items-center justify-center overflow-hidden px-6 py-16 text-center">
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-serif text-[22rem] leading-none italic opacity-[0.09]",
          theme.accent,
        )}
      >
        &amp;
      </span>
      <p className={cn("relative text-[11px] tracking-[0.3em] uppercase", theme.muted)}>{t("invite")}</p>
      {view.photoUrl && (
        <Photo url={view.photoUrl} sizes="192px" className="mt-10 aspect-[3/4] w-48 rounded-[50%] shadow-sm" />
      )}
      <Names
        view={view}
        t={t}
        heading={heading}
        className="relative mt-10 font-serif text-[3.2rem] leading-[1.02] text-balance italic"
      />
      <p className={cn("relative mt-8 font-serif text-lg", theme.accent)}>{date}</p>
    </header>
  );
}

// A magazine page: large names on the left, a wide photo, the date split into a row of three.
function ApricotHero({ view, theme, t, heading: Heading }: HeroProps) {
  const value = new Date(view.startsAt);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(view.language, { timeZone: WEDDING_TIME_ZONE, ...options }).format(value);
  return (
    <header className="flex min-h-[var(--screen)] flex-col justify-center px-6 py-14">
      <div className="mx-auto w-full max-w-md">
        <p className={cn("text-[11px] font-semibold tracking-[0.3em] uppercase", theme.accent)}>{t("invite")}</p>
        <Heading className="mt-8 font-serif text-[clamp(2.6rem,15cqw,4.2rem)] leading-[0.98] break-words">
          <span className="block">{view.partnerOne}</span>
          <span className={cn("block italic", theme.accent)}>&amp;</span>
          <span className="block">{view.partnerTwo}</span>
        </Heading>
        {view.photoUrl && (
          <Photo url={view.photoUrl} sizes="448px" className="mt-10 aspect-[4/3] w-full rounded-[2rem]" />
        )}
        <div
          className={cn("mt-10 grid grid-cols-3 divide-x border-y py-5 text-center", theme.line, "divide-current/15")}
        >
          <p className="font-serif text-[2rem] leading-none tabular-nums">{part({ day: "numeric" })}</p>
          <p className="self-center text-sm capitalize">{part({ month: "long" })}</p>
          <p className="self-center text-sm tabular-nums">{part({ year: "numeric" })}</p>
        </div>
      </div>
    </header>
  );
}

// A laurel sprig: a gentle stem with leaves along both sides.
function Sprig({ className }: { className?: string }) {
  const leaves = [0, 1, 2, 3];
  return (
    <svg viewBox="0 0 120 36" fill="none" aria-hidden="true" className={className}>
      <path d="M8 18 H112" stroke="currentColor" strokeWidth="1" />
      {leaves.flatMap((i) =>
        [-1, 1].map((side) => {
          const x = 60 + side * (14 + i * 12);
          return (
            <g key={`${i}${side}`} transform={`translate(${x} 18) rotate(${side * -30})`}>
              <ellipse cx={side * 5} cy={-6} rx="6" ry="2.4" fill="currentColor" opacity="0.85" />
              <ellipse cx={side * 5} cy={6} rx="6" ry="2.4" fill="currentColor" opacity="0.55" />
            </g>
          );
        }),
      )}
      <circle cx="60" cy="18" r="2.5" fill="currentColor" />
    </svg>
  );
}

// A twelve-petal rosette in a ring, as carved on Armenian khachkars.
function Rosette({ className }: { className?: string }) {
  const petals = Array.from({ length: 12 }, (_, index) => index * 30);
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
      className={className}
    >
      <circle cx="50" cy="50" r="47" />
      <circle cx="50" cy="50" r="42" strokeWidth="0.8" />
      {petals.map((angle) => (
        <path key={angle} d="M50 50 Q57.5 30 50 10 Q42.5 30 50 50 Z" transform={`rotate(${angle} 50 50)`} />
      ))}
      {petals.map((angle) => (
        <circle
          key={angle}
          cx="50"
          cy="6.5"
          r="1.4"
          fill="currentColor"
          stroke="none"
          transform={`rotate(${angle + 15} 50 50)`}
        />
      ))}
      <circle cx="50" cy="50" r="6" fill="currentColor" stroke="none" />
    </svg>
  );
}
