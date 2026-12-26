import { buildBackup, parseBackup, restoreBackup } from "@/lib/backup";
import type { SQLiteDatabase } from "expo-sqlite";

jest.mock("expo-sqlite", () => ({
  SQLiteDatabase: jest.fn(),
}));

const validPayload = {
  app: "borc-defteri",
  schemaVersion: 1,
  exportedAt: "2026-12-08T10:00:00.000Z",
  prayers: [
    { vakit_id: "sabah", kalan_sayi: 12 },
    { vakit_id: "yatsi", kalan_sayi: 0 },
  ],
  history: [
    { tarih: "2026-12-07T12:00:00.000Z", islem: -1, vakit_id: "sabah" },
  ],
};

describe("lib/backup", () => {
  describe("parseBackup", () => {
    it("geçerli payload'ı kabul eder", () => {
      const parsed = parseBackup(JSON.stringify(validPayload));

      expect(parsed).toEqual(validPayload);
    });

    it("bozuk JSON'u reddeder", () => {
      expect(() => parseBackup("{ bozuk")).toThrow(/JSON/);
    });

    it("başka uygulamanın yedeğini reddeder", () => {
      expect(() =>
        parseBackup(JSON.stringify({ ...validPayload, app: "baska-uygulama" })),
      ).toThrow(/yedeği değil/);
    });

    it("desteklenmeyen schemaVersion'ı reddeder", () => {
      expect(() =>
        parseBackup(JSON.stringify({ ...validPayload, schemaVersion: 2 })),
      ).toThrow(/sürüm/);
    });

    it("eksik prayers dizisini reddeder", () => {
      const { prayers: _prayers, ...withoutPrayers } = validPayload;

      expect(() => parseBackup(JSON.stringify(withoutPrayers))).toThrow(
        /prayers bir dizi olmalı/,
      );
    });

    it("geçersiz exportedAt tarihini reddeder", () => {
      expect(() =>
        parseBackup(JSON.stringify({ ...validPayload, exportedAt: "dün" })),
      ).toThrow(/exportedAt/);
    });

    it("prayers elemanının yanlış tipini reddeder", () => {
      expect(() =>
        parseBackup(
          JSON.stringify({
            ...validPayload,
            prayers: [{ vakit_id: "sabah", kalan_sayi: "12" }],
          }),
        ),
      ).toThrow(/kalan_sayi/);
    });

    it("history tarihini ayrıştırılamazsa reddeder", () => {
      expect(() =>
        parseBackup(
          JSON.stringify({
            ...validPayload,
            history: [{ tarih: "geçersiz", islem: -1, vakit_id: "sabah" }],
          }),
        ),
      ).toThrow(/tarih/);
    });

    it("history islem tam sayı değilse reddeder", () => {
      expect(() =>
        parseBackup(
          JSON.stringify({
            ...validPayload,
            history: [
              {
                tarih: "2026-12-07T12:00:00.000Z",
                islem: 1.5,
                vakit_id: "sabah",
              },
            ],
          }),
        ),
      ).toThrow(/islem/);
    });
  });

  describe("restoreBackup", () => {
    const makeDb = () => {
      const runAsync = jest.fn().mockResolvedValue(undefined);
      const db = {
        runAsync,
        withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => {
          await fn();
        }),
      };
      return { db: db as unknown as SQLiteDatabase, runAsync };
    };

    it("eski 12:00 kayıtlarını 00:00'a çeker ama gerçek saatli kayıtları korur", async () => {
      const { db, runAsync } = makeDb();
      const legacyNoon = new Date(2026, 11, 7, 12, 0, 0).toISOString();
      const pastRealTime = new Date(2026, 11, 6, 14, 5, 30).toISOString();
      const backdatedMidnight = new Date(2026, 11, 5).toISOString();
      const payload = {
        ...validPayload,
        history: [
          { tarih: legacyNoon, islem: -1, vakit_id: "sabah" },
          { tarih: pastRealTime, islem: 1, vakit_id: "ogle" },
          { tarih: backdatedMidnight, islem: -1, vakit_id: "yatsi" },
        ],
      };

      const result = await restoreBackup(
        db,
        parseBackup(JSON.stringify(payload)),
      );

      expect(result.history).toBe(3);
      const inserts = runAsync.mock.calls.filter((call) =>
        String(call[0]).startsWith("INSERT INTO history_logs"),
      );
      expect(inserts.map((call) => call[1][0])).toEqual([
        new Date(2026, 11, 7).toISOString(),
        pastRealTime,
        backdatedMidnight,
      ]);
    });
  });

  describe("buildBackup", () => {
    it("iki tabloyu okuyup parseBackup ile roundtrip yapar", async () => {
      const db = {
        getAllAsync: jest
          .fn()
          .mockResolvedValueOnce([
            { vakit_id: "sabah", kalan_sayi: 12 },
            { vakit_id: "yatsi", kalan_sayi: 0 },
          ])
          .mockResolvedValueOnce([
            { tarih: "2026-12-07T12:00:00.000Z", islem: -1, vakit_id: "sabah" },
          ]),
      };

      const payload = await buildBackup(db as unknown as SQLiteDatabase);
      const parsed = parseBackup(JSON.stringify(payload));

      expect(db.getAllAsync).toHaveBeenCalledTimes(2);
      expect(parsed.app).toBe("borc-defteri");
      expect(parsed.schemaVersion).toBe(1);
      expect(parsed.prayers).toEqual(validPayload.prayers);
      expect(parsed.history).toEqual(validPayload.history);
      expect(Date.parse(parsed.exportedAt)).not.toBeNaN();
    });
  });
});
