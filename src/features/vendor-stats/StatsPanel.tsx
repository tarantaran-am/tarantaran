import { getFormatter, getTranslations } from "next-intl/server";
import { getCardStats, RECENT_DAYS, type CardStats, type Count } from "./queries";

const METRICS = ["reveals", "clicks", "leads", "favorites"] as const satisfies (keyof CardStats)[];

// How couples act on the vendor's card: the last 30 days large, all the time since below.
export async function StatsPanel({ accountId }: { accountId: string }) {
  const stats = await getCardStats(accountId);
  if (!stats) return null;
  const [t, format] = await Promise.all([getTranslations("VendorStats"), getFormatter()]);
  const number = (value: number) => format.number(value);

  return (
    <section className="flex flex-col gap-6">
      <div className="max-w-2xl">
        <h2 className="font-serif text-[length:var(--text-section-sm)] leading-tight text-foreground">{t("title")}</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          {t("description", { days: RECENT_DAYS })}
        </p>
      </div>
      <dl className="grid max-w-3xl grid-cols-2 gap-3 md:grid-cols-4">
        {METRICS.map((metric) => {
          const count: Count = stats[metric];
          return (
            <div key={metric} className="flex flex-col rounded-[20px] bg-muted p-5">
              <dt className="text-sm leading-snug text-muted-foreground">{t(`metrics.${metric}`)}</dt>
              <dd className="mt-auto pt-3">
                <span className="block font-serif text-[2rem] leading-none text-foreground tabular-nums">
                  {number(count.recent)}
                </span>
                <span className="mt-2 block text-xs text-muted-foreground">
                  {t("total", { count: number(count.total) })}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
