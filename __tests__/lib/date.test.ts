import {
  addDays,
  buildDayWindow,
  centerOffset,
  dayKey,
  dayStart,
  eachDay,
  fromDayKey,
  toLogTimestamp,
  weekCenterKeyOf,
  weekKeys,
  weekStartKeyOf,
} from "@/lib/date";

describe("dayStart", () => {
  it("returns local midnight of the same calendar day", () => {
    const result = dayStart(new Date(2026, 11, 7, 23, 59, 59, 999));

    expect(result).toEqual(new Date(2026, 11, 7));
  });
});

describe("addDays", () => {
  it("moves across month boundaries", () => {
    expect(dayKey(addDays(new Date(2026, 11, 1), -1))).toBe("2026-11-30");
  });

  it("moves across year boundaries", () => {
    expect(dayKey(addDays(new Date(2026, 0, 1), -1))).toBe("2025-12-31");
  });

  it("handles a DST change without skipping a day", () => {
    // 2026-03-29 Türkiye'de yaz saati geçişi yok; AB'deki geçişi taklit eder.
    expect(dayKey(addDays(new Date(2026, 2, 28), 1))).toBe("2026-03-29");
  });
});

describe("toLogTimestamp", () => {
  it("writes local noon so the ISO round-trip keeps the same calendar day", () => {
    const logDate = new Date(2026, 11, 7, 23, 45);
    const iso = toLogTimestamp(logDate);
    const parsed = new Date(iso);

    expect(parsed.getHours()).toBe(12);
    expect(dayKey(parsed)).toBe("2026-12-07");
  });

  it("keeps the day for a date already at local midnight", () => {
    expect(dayKey(new Date(toLogTimestamp(new Date(2026, 0, 1))))).toBe(
      "2026-01-01",
    );
  });
});

describe("dayKey / fromDayKey", () => {
  it("round-trips a local day", () => {
    const date = new Date(2026, 11, 7);

    expect(fromDayKey(dayKey(date))).toEqual(date);
  });

  it("pads month and day", () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("buildDayWindow", () => {
  const today = new Date(2026, 11, 7, 15, 30);

  it("covers the last 30 local days including today", () => {
    const { start, end } = buildDayWindow(today, today);

    expect(dayKey(start)).toBe("2026-11-08");
    expect(eachDay(start, end)).toHaveLength(30);
  });

  it("ends at today's last millisecond, never tomorrow", () => {
    const { end } = buildDayWindow(today, today);

    expect(end.getDate()).toBe(7);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
  });

  it("extends the window when the selected day is older than 30 days", () => {
    const { start } = buildDayWindow(new Date(2026, 9, 1), today);

    expect(dayKey(start)).toBe("2026-10-01");
  });

  it("clamps a future selection back to today", () => {
    const { start } = buildDayWindow(new Date(2026, 11, 20), today);

    expect(dayKey(start)).toBe("2026-11-08");
  });

  it("keeps a selected day inside the default window without shrinking it", () => {
    const { start } = buildDayWindow(new Date(2026, 11, 1), today);

    expect(dayKey(start)).toBe("2026-11-08");
  });
});

describe("centerOffset", () => {
  const columnWidth = 46;

  it("centers the first day at the top of the scroll range", () => {
    expect(centerOffset(0, columnWidth, 360, 30)).toBe(0);
  });

  it("centers a middle day at index * columnWidth", () => {
    expect(centerOffset(10, columnWidth, 360, 30)).toBe(460);
  });

  it("clamps the last day to the maximum scroll", () => {
    expect(centerOffset(29, columnWidth, 360, 30)).toBe(29 * columnWidth);
  });

  it("returns zero when the only day fills the viewport", () => {
    expect(centerOffset(0, columnWidth, 360, 1)).toBe(0);
  });
});

describe("weekKeys", () => {
  it("returns the Monday–Sunday week for a Sunday in local time", () => {
    const keys = weekKeys(new Date(2026, 11, 6, 23, 45));

    expect(keys).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("keeps Monday itself as the first day of its week", () => {
    const keys = weekKeys(new Date(2026, 10, 30, 0, 5));

    expect(keys[0]).toBe("2026-11-30");
    expect(keys[6]).toBe("2026-12-06");
  });

  it("crosses a year boundary when the week spans two years", () => {
    const keys = weekKeys(new Date(2027, 0, 1));

    expect(keys).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("weekStartKeyOf", () => {
  it("returns the same Monday for every weekday of the week", () => {
    const expected = "2026-12-07";

    ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-13"].forEach(
      (key) => {
        expect(weekStartKeyOf(key)).toBe(expected);
      },
    );
  });

  it("treats Sunday as the last day of the previous Monday's week", () => {
    expect(weekStartKeyOf("2026-12-13")).toBe("2026-12-07");
    expect(weekStartKeyOf("2026-12-06")).toBe("2026-11-30");
  });

  it("keeps Monday itself as the week start (previous Sunday is another week)", () => {
    expect(weekStartKeyOf("2026-12-07")).toBe("2026-12-07");
    expect(weekStartKeyOf("2026-12-06")).not.toBe(
      weekStartKeyOf("2026-12-07"),
    );
  });
});

describe("weekCenterKeyOf", () => {
  it("returns the Thursday of the week for any day in it", () => {
    expect(weekCenterKeyOf("2026-12-07")).toBe("2026-12-10");
    expect(weekCenterKeyOf("2026-12-09")).toBe("2026-12-10");
    expect(weekCenterKeyOf("2026-12-13")).toBe("2026-12-10");
  });

  it("moves to the next Thursday across a week boundary", () => {
    expect(weekCenterKeyOf("2026-12-06")).toBe("2026-12-03");
    expect(weekCenterKeyOf("2026-12-07")).toBe("2026-12-10");
  });
});
