import type { InvitationTemplateName } from "./content";

// The templates share every section and differ in their first screen and in these styles.
export type InvitationTheme = {
  /** Plain colours for what can't take classes: the home-screen app's splash, the link preview, the picker. */
  colors: { page: string; text: string; accent: string };
  /** The first screen's colours where they differ from the page's, for the gallery card. */
  cover?: { page: string; text: string; accent: string };
  page: string;
  muted: string;
  accent: string;
  line: string;
  card: string;
  button: string;
  input: string;
  names: string;
  heading: string;
};

export const THEMES: Record<InvitationTemplateName, InvitationTheme> = {
  // Cream paper, serif headings, burgundy accents.
  classic: {
    colors: { page: "#faf6f0", text: "#2e2724", accent: "#8e3b55" },
    page: "bg-[#faf6f0] text-[#2e2724]",
    muted: "text-[#2e2724]/70",
    accent: "text-[#8e3b55]",
    line: "border-[#2e2724]/12",
    card: "bg-white/70",
    button: "bg-[#8e3b55] text-white hover:bg-[#7a3249]",
    input: "border-[#2e2724]/15 bg-white focus-visible:border-[#8e3b55]",
    names: "font-serif",
    heading: "font-serif text-[1.618rem]",
  },
  // White, a lot of air, a large date, thin lines.
  minimal: {
    colors: { page: "#ffffff", text: "#171717", accent: "#171717" },
    page: "bg-white text-neutral-900",
    muted: "text-neutral-500",
    accent: "text-neutral-900",
    line: "border-neutral-200",
    card: "bg-neutral-50",
    button: "bg-neutral-900 text-white hover:bg-neutral-700",
    input: "border-neutral-200 bg-white focus-visible:border-neutral-900",
    names: "font-sans font-light uppercase tracking-[0.18em]",
    heading: "font-sans text-[11px] font-medium uppercase tracking-[0.3em]",
  },
  // The couple's photo over the whole first screen, the details on warm paper below it.
  photo: {
    colors: { page: "#f6f2ed", text: "#221d1b", accent: "#6f4e37" },
    page: "bg-[#f6f2ed] text-[#221d1b]",
    muted: "text-[#221d1b]/70",
    accent: "text-[#6f4e37]",
    line: "border-[#221d1b]/12",
    card: "bg-white/80",
    button: "bg-[#221d1b] text-white hover:bg-[#3a322f]",
    input: "border-[#221d1b]/15 bg-white focus-visible:border-[#221d1b]",
    names: "font-serif",
    heading: "font-serif text-[1.618rem]",
  },
  // Sage paper, an arch of thin lines and a sprig of leaves.
  garden: {
    colors: { page: "#eef0e8", text: "#2c362c", accent: "#5b7253" },
    page: "bg-[#eef0e8] text-[#2c362c]",
    muted: "text-[#2c362c]/70",
    accent: "text-[#5b7253]",
    line: "border-[#2c362c]/15",
    card: "bg-white/60",
    button: "bg-[#5b7253] text-white hover:bg-[#4b6045]",
    input: "border-[#2c362c]/15 bg-white focus-visible:border-[#5b7253]",
    names: "font-serif",
    heading: "font-serif text-[1.618rem]",
  },
  // Night blue and gold: an evening reception, framed like an engraved card.
  evening: {
    colors: { page: "#151a2c", text: "#f2ece0", accent: "#c9a96e" },
    page: "bg-[#151a2c] text-[#f2ece0]",
    muted: "text-[#f2ece0]/65",
    accent: "text-[#c9a96e]",
    line: "border-[#c9a96e]/30",
    card: "bg-white/[0.06]",
    button: "bg-[#c9a96e] text-[#151a2c] hover:bg-[#d8bc86]",
    input:
      "border-[#f2ece0]/20 bg-white/[0.06] text-[#f2ece0] placeholder:text-[#f2ece0]/45 focus-visible:border-[#c9a96e]",
    names: "font-serif",
    heading: "font-serif text-[1.618rem] text-[#c9a96e]",
  },
  // Pomegranate red first screen with an Armenian rosette, the details on cream below.
  pomegranate: {
    colors: { page: "#fbf5ee", text: "#3a1a1e", accent: "#8a2232" },
    cover: { page: "#6e1a26", text: "#fbf0e4", accent: "#e8c79c" },
    page: "bg-[#fbf5ee] text-[#3a1a1e]",
    muted: "text-[#3a1a1e]/70",
    accent: "text-[#8a2232]",
    line: "border-[#3a1a1e]/12",
    card: "bg-white/80",
    button: "bg-[#8a2232] text-white hover:bg-[#741c2a]",
    input: "border-[#3a1a1e]/15 bg-white focus-visible:border-[#8a2232]",
    names: "font-serif",
    heading: "font-serif text-[1.618rem]",
  },
  // Powder pink, italic names and a large soft ampersand.
  blush: {
    colors: { page: "#f8eeeb", text: "#3e2a2c", accent: "#b2687a" },
    page: "bg-[#f8eeeb] text-[#3e2a2c]",
    muted: "text-[#3e2a2c]/70",
    accent: "text-[#b2687a]",
    line: "border-[#3e2a2c]/12",
    card: "bg-white/70",
    button: "bg-[#b2687a] text-white hover:bg-[#9c5868]",
    input: "border-[#3e2a2c]/15 bg-white focus-visible:border-[#b2687a]",
    names: "font-serif italic",
    heading: "font-serif text-[1.618rem] italic",
  },
  // Apricot and terracotta, laid out like a magazine page: large names on the left, the date in a row.
  apricot: {
    colors: { page: "#f5e6d3", text: "#2b2019", accent: "#b9612a" },
    page: "bg-[#f5e6d3] text-[#2b2019]",
    muted: "text-[#2b2019]/70",
    accent: "text-[#b9612a]",
    line: "border-[#2b2019]/15",
    card: "bg-white/55",
    button: "bg-[#b9612a] text-white hover:bg-[#a05223]",
    input: "border-[#2b2019]/15 bg-white focus-visible:border-[#b9612a]",
    names: "font-serif",
    heading: "font-sans text-[11px] font-semibold uppercase tracking-[0.3em] text-[#b9612a]",
  },
};
