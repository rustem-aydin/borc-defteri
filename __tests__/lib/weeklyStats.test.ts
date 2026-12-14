import {
  DEFAULT_WEEKLY_TARGET,
  chartColumnWidth,
  isSelectableDayKey,
  isWeekPending,
  resolveWeeklyTarget,
  sumWeekTotal,
  weekProgressPercent,
} from "@/lib/weeklyStats";

describe("resolveWeeklyTarget", () => {
  it("uses the stored weekly target when present", () => {
    expect(resolveWeeklyTarget("5", "40")).toBe(40);
  });

  it("does not raise a stored weekly target above daily × 7", () => {
    // Spec: yoksa günlük × 7. Kayıtlı hedef varsa aynen kullanılır.
    expect(resolveWeeklyTarget("10", "20")).toBe(20);
  });

  it("falls back to daily × 7 when no weekly target is stored", () => {
    expect(resolveWeeklyTarget("5", null)).toBe(35);
    expect(resolveWeeklyTarget("3", null)).toBe(21);
  });

  it("falls back to the default when neither target is stored", () => {
    expect(resolveWeeklyTarget(null, null)).toBe(DEFAULT_WEEKLY_TARGET);
    expect(resolveWeeklyTarget("0", null)).toBe(DEFAULT_WEEKLY_TARGET);
  });

  it("ignores a garbage weekly value", () => {
    expect(resolveWeeklyTarget("4", "abc")).toBe(28);
    expect(resolveWeeklyTarget(null, "0")).toBe(DEFAULT_WEEKLY_TARGET);
  });
});

describe("weekProgressPercent", () => {
  it("computes the share of the target", () => {
    expect(weekProgressPercent(14, 35)).toBe(40);
  });

  it("clamps at 100 and never goes negative", () => {
    expect(weekProgressPercent(70, 35)).toBe(100);
    expect(weekProgressPercent(-3, 35)).toBe(0);
  });

  it("returns 0 for a zero or invalid target", () => {
    expect(weekProgressPercent(10, 0)).toBe(0);
    expect(weekProgressPercent(10, Number.NaN)).toBe(0);
  });
});

describe("sumWeekTotal", () => {
  it("sums the seven column values and treats empty days as zero", () => {
    expect(
      sumWeekTotal([
        { val: "3" },
        { val: "0" },
        { val: 2 },
        { val: "" },
        { val: "1" },
        { val: "0" },
        { val: "0" },
      ]),
    ).toBe(6);
  });

  it("returns 0 for an empty week", () => {
    expect(sumWeekTotal([])).toBe(0);
  });
});

describe("isSelectableDayKey", () => {
  it("allows today and past days only", () => {
    expect(isSelectableDayKey("2026-12-06", "2026-12-07")).toBe(true);
    expect(isSelectableDayKey("2026-12-07", "2026-12-07")).toBe(true);
    expect(isSelectableDayKey("2026-12-08", "2026-12-07")).toBe(false);
  });
});

describe("isWeekPending", () => {
  it("is pending while loading or while the previous week's data is shown", () => {
    expect(isWeekPending(true, false)).toBe(true);
    expect(isWeekPending(false, true)).toBe(true);
    expect(isWeekPending(false, false)).toBe(false);
  });
});

describe("chartColumnWidth", () => {
  it("splits the measured width into seven equal columns minus the right pad", () => {
    // 7 sütun + 10px sağ pay = ölçülen grafik genişliği.
    expect(chartColumnWidth(360, 7)).toBe(50);
    expect(chartColumnWidth(360, 7) * 7 + 10).toBe(360);
  });

  it("returns 0 for an unmeasured width or no columns", () => {
    expect(chartColumnWidth(0, 7)).toBe(0);
    expect(chartColumnWidth(360, 0)).toBe(0);
  });

  it("keeps the whole week inside the measured width", () => {
    for (const width of [280, 320, 375, 414, 768]) {
      const columnWidth = chartColumnWidth(width, 7);
      expect(columnWidth * 7).toBeLessThanOrEqual(width);
      expect(columnWidth).toBeGreaterThan(0);
    }
  });
});
