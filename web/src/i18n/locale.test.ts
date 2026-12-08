import { describe, expect, it, vi } from "vitest";
import { RAL_COLORS, RAL_FAMILY_ORDER } from "@/constants/ralColors";
import { createFormatters, localDateInputValue, readPreferredLanguage, resolveLanguage, translate } from "./locale";
import { englishMessages, spanishMessages, type MessageKey } from "./messages";
import { colourFamily, colourName, hasEnglishColourName } from "./ralLabels";

describe("demo languages", () => {
  it("uses English by default and ignores unsupported saved languages", () => {
    expect(resolveLanguage(null)).toBe("en");
    expect(resolveLanguage("en")).toBe("en");
    expect(resolveLanguage("fr")).toBe("en");
    expect(resolveLanguage("es")).toBe("es");
  });

  it("reads a remembered preference and works when browser storage is unavailable", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => "es" } });
    try {
      expect(readPreferredLanguage()).toBe("es");
      vi.stubGlobal("window", { get localStorage() { throw new Error("blocked"); } });
      expect(readPreferredLanguage()).toBe("en");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps complete catalogs with the same interpolation variables", () => {
    expect(Object.keys(spanishMessages).sort()).toEqual(Object.keys(englishMessages).sort());
    const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    for (const key of Object.keys(englishMessages) as MessageKey[]) {
      expect(englishMessages[key].trim(), key).not.toBe("");
      expect(spanishMessages[key].trim(), key).not.toBe("");
      expect(placeholders(englishMessages[key]), key).toEqual(placeholders(spanishMessages[key]));
    }
  });

  it("translates statuses and preserves user-entered values in confirmation messages", () => {
    expect(translate("en", "Borrador")).toBe("Draft");
    expect(translate("es", "Borrador")).toBe("Borrador");
    const name = "Mecánica del Norte";
    expect(translate("en", "¿Archivar a {name}? Se conservará su historial.", { name })).toContain(name);
  });

  it("formats euros, decimals and date-only values for each language", () => {
    const english = createFormatters("en");
    const spanish = createFormatters("es");
    expect(english.formatCurrency(1250.5)).toBe("€1,250.50");
    expect(spanish.formatCurrency(1250.5)).toMatch(/^1250,50\s€$/);
    expect(english.formatNumber(12.5)).toBe("12.5");
    expect(spanish.formatNumber(12.5)).toBe("12,5");
    expect(english.formatDate("2026-12-06", { dateStyle: "long" })).toContain("6 December");
    expect(spanish.formatDate("2026-12-06", { dateStyle: "long" })).toContain("6 de diciembre");
    expect(localDateInputValue(new Date(2026, 6, 6, 0, 0))).toBe("2026-07-06");
    expect(english.formatDate("")).toBe("—");
  });

  it("covers every colour and family in the picker", () => {
    for (const code of Object.keys(RAL_COLORS)) {
      expect(hasEnglishColourName(code), code).toBe(true);
      expect(colourName(code, "es"), code).toBe(RAL_COLORS[code].name);
    }
    for (const family of RAL_FAMILY_ORDER) expect(colourFamily(family, "en")).not.toBe(family);
    expect(colourName("RAL 7016", "en")).toBe("Anthracite grey");
  });
});
