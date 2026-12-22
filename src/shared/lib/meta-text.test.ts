import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hy from "../../../messages/hy.json";
import ru from "../../../messages/ru.json";
import { CATEGORIES } from "@/shared/config/category";
import { DESCRIPTION_MAX, clipText, titleWithinLimit, withCallToAction } from "./meta-text";

describe("clipText", () => {
  it("leaves a short text alone, apart from its spacing", () => {
    expect(clipText("  Зал\n\nв  Ереване ", 40)).toBe("Зал в Ереване");
  });

  it("cuts between words and drops the punctuation before the ellipsis", () => {
    expect(clipText("Зал, ресторан и сад", 8)).toBe("Зал…");
    expect(clipText("Зал, ресторан и сад", 14)).toBe("Зал, ресторан…");
  });

  it("cuts a single long word where it has to", () => {
    expect(clipText("абвгдежз", 5)).toBe("абвг…");
  });
});

describe("withCallToAction", () => {
  const call = "Отправьте запрос напрямую.";

  it("keeps the call whole within the limit, however long the text", () => {
    const result = withCallToAction("Банкетный зал в Ереване. ".repeat(40), call);
    expect(result.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(result.endsWith(`… ${call}`)).toBe(true);
  });

  it("ends the text with a stop only when it has none", () => {
    expect(withCallToAction("Music is life", call)).toBe(`Music is life. ${call}`);
    expect(withCallToAction("Music is life!", call)).toBe(`Music is life! ${call}`);
    expect(withCallToAction("Սրահ Երևանում", call, "։")).toBe(`Սրահ Երևանում։ ${call}`);
    expect(withCallToAction("", call)).toBe(call);
  });
});

describe("titleWithinLimit", () => {
  it("drops the brand only from a title it would make too long", () => {
    expect(titleWithinLimit("Baobab — зал в Ереване")).toBe("Baobab — зал в Ереване");
    const long = "Palladium Hall — зал в Ереване: фото, адрес, телефон";
    expect(titleWithinLimit(long)).toEqual({ absolute: long });
  });
});

describe.each([
  ["hy", hy],
  ["ru", ru],
  ["en", en],
] as const)("category descriptions in %s", (locale, messages) => {
  it.each(CATEGORIES)("%s fits uncut", (category) => {
    const t = createTranslator({ locale, messages });
    const title = t("CategoryPage.metaTitle", { title: t(`Category.${category}.title`) });
    const text = t("CategoryPage.metaDescription", { title, count: 109 });
    const call = t("CategoryPage.metaCall");
    expect(withCallToAction(text, call)).toBe(`${text} ${call}`);
  });
});
