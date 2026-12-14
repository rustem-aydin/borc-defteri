import { buildBackup, parseBackup } from "@/lib/backup";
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
