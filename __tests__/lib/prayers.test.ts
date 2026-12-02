import { i18n } from "@/lib/i18n";
import en from "@/lib/i18n/locales/en-US/translation.json";
import tr from "@/lib/i18n/locales/tr-TR/translation.json";
import { getPrayerMetadata, PRAYER_KEYS } from "@/lib/prayers";

describe("lib/prayers", () => {
  it("provides metadata for every vakit", () => {
    for (const key of PRAYER_KEYS) {
      const meta = getPrayerMetadata(key);
      expect(meta).toBeDefined();
      expect(meta.color).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(meta.image).toBeTruthy();
    }
  });

  it("resolves the vakit label from the active locale at call time", () => {
    const originalLocale = i18n.locale;
    try {
      i18n.locale = "tr";
      expect(getPrayerMetadata("sabah").label).toBe(tr.diger.vakitler.sabah);

      i18n.locale = "en";
      expect(getPrayerMetadata("sabah").label).toBe(en.diger.vakitler.sabah);
    } finally {
      i18n.locale = originalLocale;
    }
  });
});
