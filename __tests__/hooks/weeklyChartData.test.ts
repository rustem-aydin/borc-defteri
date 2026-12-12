import {
  buildWeekChartData,
  createEmptyChartDatum,
  type ChartDatum,
} from "@/hooks/useWeeklyHistoryQuery";
import { i18n } from "@/lib/i18n";
import { weekKeys } from "@/lib/date";

function filled(key: string, val: number): ChartDatum {
  const base = createEmptyChartDatum(key);
  return {
    ...base,
    val: val.toString(),
    color: "#059669",
    segments: [{ vakit: "sabah", c: "#ecd4d3", h: val }],
  };
}

describe("createEmptyChartDatum", () => {
  it("produces a visible empty column with labels for the day", () => {
    const months = i18n.t("home.months") as string[];
    const datum = createEmptyChartDatum("2026-12-07");

    expect(datum.key).toBe("2026-12-07");
    expect(datum.val).toBe("0");
    expect(datum.segments).toEqual([]);
    expect(datum.color).toBe("#bec9c8");
    // 2026-12-07 Pazartesi: gün etiketi ve tarih etiketi üretilmeli.
    expect(datum.day).toBe(i18n.t("diger.gunler.0"));
    expect(datum.dateLabel).toBe(`7 ${months[11]}`);
  });
});

describe("buildWeekChartData", () => {
  const selected = new Date(2026, 11, 9); // Çarşamba
  const keys = weekKeys(selected);

  it("returns the selected week's seven days in order", () => {
    const result = buildWeekChartData(keys, []);

    expect(result).toHaveLength(7);
    expect(result.map((d) => d.key)).toEqual(keys);
  });

  it("keeps future or missing days as visible empty columns", () => {
    const result = buildWeekChartData(keys, [filled(keys[0], 3)]);

    expect(result[0].val).toBe("3");
    expect(result[0].segments).toHaveLength(1);
    for (const key of keys.slice(1)) {
      const day = result.find((d) => d.key === key)!;
      expect(day.val).toBe("0");
      expect(day.segments).toEqual([]);
      expect(day.day).not.toBe("");
      expect(day.dateLabel).not.toBe("");
    }
  });

  it("ignores data from another week (stale keepPreviousData window)", () => {
    const otherWeekKeys = weekKeys(new Date(2026, 10, 30));
    const stale = otherWeekKeys.map((key) => filled(key, 9));
    // Bir de seçili haftanın tek günü gerçek veriyle gelir.
    const result = buildWeekChartData(keys, [...stale, filled(keys[3], 2)]);

    expect(result.map((d) => d.key)).toEqual(keys);
    expect(result[3].val).toBe("2");
    expect(result.filter((d) => d.val === "9")).toHaveLength(0);
    expect(result.reduce((sum, d) => sum + Number(d.val), 0)).toBe(2);
  });
});
