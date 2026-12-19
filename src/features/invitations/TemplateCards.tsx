import { cn } from "cn";
import { Link } from "@/i18n/navigation";
import { INVITATION_TEMPLATES, type InvitationTemplateName } from "./content";
import { THEMES } from "./themes";

// The template gallery of the builder page and of each template page: a small card in the template's
// colours, linking to its example.
export function TemplateCards({
  names,
  current,
  className,
}: {
  names: Record<InvitationTemplateName, string>;
  current?: InvitationTemplateName;
  className?: string;
}) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-4", className)}>
      {INVITATION_TEMPLATES.map((template) => {
        const { page, text, accent } = THEMES[template].cover ?? THEMES[template].colors;
        return (
          <li key={template}>
            <Link
              href={`/invitations/templates/${template}`}
              aria-current={template === current ? "page" : undefined}
              className={cn(
                "group flex aspect-[3/4] flex-col items-center justify-center gap-3 rounded-[20px] px-3 text-center ring-1 ring-foreground/10 transition-shadow hover:shadow-md",
                template === current && "ring-2 ring-foreground",
              )}
              style={{ backgroundColor: page, color: text }}
            >
              <span className="font-serif text-[1.35rem] leading-tight italic">A &amp; D</span>
              <span className="h-px w-8" style={{ backgroundColor: accent }} />
              <span className="text-[11px] leading-snug tracking-[0.12em] uppercase">{names[template]}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
