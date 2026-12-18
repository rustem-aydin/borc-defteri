import { i18n } from "@/lib/i18n";
import {
  addDays,
  dayKey,
  dayStart,
  fromDayKey,
  logDateLabel,
  logTimeLabel,
  normalizeLogTimestamp,
  resolveLogTimestamp,
  toLogTimestamp,
  weekKeys,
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
  it("writes local midnight so the ISO round-trip keeps the same calendar day", () => {
    const logDate = new Date(2026, 11, 7, 23, 45);
    const iso = toLogTimestamp(logDate);
    const parsed = new Date(iso);

    expect(parsed.getHours()).toBe(0);
    expect(parsed.getMinutes()).toBe(0);
    expect(dayKey(parsed)).toBe("2026-12-07");
  });

  it("does not shift to the previous day near midnight", () => {
    const parsed = new Date(
      toLogTimestamp(new Date(2026, 11, 7, 23, 59, 59, 999)),
    );

    expect(parsed).toEqual(new Date(2026, 11, 7));
    expect(dayKey(parsed)).toBe("2026-12-07");
  });

  it("keeps the day for a date already at local midnight", () => {
    expect(dayKey(new Date(toLogTimestamp(new Date(2026, 0, 1))))).toBe(
      "2026-01-01",
    );
  });
});

describe("resolveLogTimestamp", () => {
  const now = new Date(2026, 11, 7, 14, 5, 30);

  it("stamps today's record with the real instant", () => {
    const iso = resolveLogTimestamp(new Date(2026, 11, 7, 9, 15), now);

    expect(iso).toBe(now.toISOString());
  });

  it("stamps today's record even when the selected day is at local midnight", () => {
    // Ana ekran seçili günü gece yarısıyla taşır: saat kaybolmamalı.
    const iso = resolveLogTimestamp(dayStart(now), now);

    expect(new Date(iso).getHours()).toBe(14);
    expect(new Date(iso).getMinutes()).toBe(5);
  });

  it("writes a past day at its local midnight", () => {
    const iso = resolveLogTimestamp(new Date(2026, 11, 3, 21, 45), now);
    const parsed = new Date(iso);

    expect(parsed.getHours()).toBe(0);
    expect(parsed.getMinutes()).toBe(0);
    expect(dayKey(parsed)).toBe("2026-12-03");
  });

  it("treats the day before a just-past-midnight now as a past day", () => {
    const justAfterMidnight = new Date(2026, 11, 8, 0, 0, 1);
    const iso = resolveLogTimestamp(
      new Date(2026, 11, 7, 23, 59, 59),
      justAfterMidnight,
    );
    const parsed = new Date(iso);

    expect(dayKey(parsed)).toBe("2026-12-07");
    expect(parsed).toEqual(new Date(2026, 11, 7));
  });

  it("stamps today with the real clock time right after midnight", () => {
    const justAfterMidnight = new Date(2026, 11, 8, 0, 0, 1);
    const iso = resolveLogTimestamp(
      dayStart(justAfterMidnight),
      justAfterMidnight,
    );

    expect(iso).toBe(justAfterMidnight.toISOString());
    expect(new Date(iso).getHours()).toBe(0);
    expect(new Date(iso).getSeconds()).toBe(1);
  });

  it("uses the real instant when no day is given", () => {
    expect(resolveLogTimestamp(undefined, now)).toBe(now.toISOString());
  });

  it("gives distinct stamps to two taps in the same second only if time moves", () => {
    const later = new Date(now.getTime() + 1500);
    expect(resolveLogTimestamp(dayStart(now), now)).not.toBe(
      resolveLogTimestamp(dayStart(later), later),
    );
  });
});

describe("normalizeLogTimestamp", () => {
  const now = new Date(2026, 11, 7, 18, 0, 0);

  it("moves a past record stamped at local noon to local midnight", () => {
    const oldNoon = new Date(2026, 11, 3, 12, 0, 0).toISOString();
    const normalized = normalizeLogTimestamp(oldNoon, now);

    expect(new Date(normalized)).toEqual(new Date(2026, 11, 3));
    expect(dayKey(new Date(normalized))).toBe("2026-12-03");
  });

  it("keeps today's record at its real clock time", () => {
    const today = new Date(2026, 11, 7, 14, 5, 30).toISOString();

    expect(normalizeLogTimestamp(today, now)).toBe(today);
  });

  it("leaves invalid timestamps untouched", () => {
    expect(normalizeLogTimestamp("geçersiz", now)).toBe("geçersiz");
  });
});

describe("logTimeLabel", () => {
  const now = new Date(2026, 11, 7, 18, 0, 0);

  it("shows the clock time for a record made today", () => {
    const label = logTimeLabel(new Date(2026, 11, 7, 14, 5).toISOString(), now);

    expect(label).toContain("14");
    expect(label).toContain("05");
  });

  it("shows 00:00 for a past day", () => {
    const label = logTimeLabel(
      toLogTimestamp(new Date(2026, 11, 3, 21, 45)),
      now,
    );

    expect(label).toBe("00:00");
  });

  it("shows 00:00 for a legacy past record stamped at noon", () => {
    const legacyNoon = new Date(2026, 11, 3, 12, 0, 0).toISOString();

    expect(logTimeLabel(legacyNoon, now)).toBe("00:00");
  });

  it("treats yesterday as a past day", () => {
    const label = logTimeLabel(
      toLogTimestamp(new Date(2026, 11, 6, 7, 0)),
      now,
    );

    expect(label).toBe("00:00");
  });
});

describe("logDateLabel", () => {
  it("formats a past record's calendar day", () => {
    const months = i18n.t("home.months") as string[];
    const label = logDateLabel(toLogTimestamp(new Date(2026, 11, 3, 21, 45)));

    expect(label).toBe(`3 ${months[11]}`);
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

  it("moves to the previous week when the selected day is a Monday", () => {
    const keys = weekKeys(new Date(2026, 11, 7));

    expect(keys[0]).toBe("2026-12-07");
    expect(weekKeys(new Date(2026, 11, 8))[0]).toBe("2026-12-07");
    expect(weekKeys(new Date(2026, 11, 14))[0]).toBe("2026-12-14");
  });
});
