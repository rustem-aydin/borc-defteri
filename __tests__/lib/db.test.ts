import { migrateDbIfNeeded, PRAYER_KEYS } from "@/lib/db";

// Mock expo-sqlite
const mockDb = {
  getFirstAsync: jest.fn(),
  getAllAsync: jest.fn(),
  execAsync: jest.fn(),
  runAsync: jest.fn(),
};

jest.mock("expo-sqlite", () => ({
  SQLiteDatabase: jest.fn(),
}));

describe("lib/db", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.getAllAsync.mockResolvedValue([]);
  });

  describe("migrateDbIfNeeded", () => {
    it("creates tables and seeds prayers when version is 0", async () => {
      mockDb.getFirstAsync.mockResolvedValue({ user_version: 0 });

      await migrateDbIfNeeded(mockDb as any);

      // Should create tables
      expect(mockDb.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS prayers"),
      );
      expect(mockDb.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS history_logs"),
      );

      // Should seed all 6 prayers
      expect(mockDb.runAsync).toHaveBeenCalledTimes(PRAYER_KEYS.length);
      for (const key of PRAYER_KEYS) {
        expect(mockDb.runAsync).toHaveBeenCalledWith(
          "INSERT OR IGNORE INTO prayers (vakit_id, kalan_sayi) VALUES (?, ?)",
          [key, 0],
        );
      }

      // Creates schema at version 1, then applies the timestamp migration to 2.
      expect(mockDb.execAsync).toHaveBeenCalledWith("PRAGMA user_version = 1");
      expect(mockDb.execAsync).toHaveBeenCalledWith("PRAGMA user_version = 2");
    });

    it("normalizes legacy noon records but keeps real clock times when upgrading from version 1", async () => {
      mockDb.getFirstAsync.mockResolvedValue({ user_version: 1 });
      const pastNoon = new Date(2020, 0, 5, 12, 0, 0).toISOString();
      const pastRealTime = new Date(2020, 0, 4, 14, 5, 30).toISOString();
      const today = new Date();
      today.setHours(14, 5, 30, 0);
      const todayStamp = today.toISOString();
      mockDb.getAllAsync.mockResolvedValue([
        { id: 1, tarih: pastNoon },
        { id: 2, tarih: pastRealTime },
        { id: 3, tarih: todayStamp },
      ]);

      await migrateDbIfNeeded(mockDb as any);

      expect(mockDb.runAsync).toHaveBeenCalledTimes(1);
      const [sql, params] = mockDb.runAsync.mock.calls[0];
      expect(sql).toBe("UPDATE history_logs SET tarih = ? WHERE id = ?");
      expect(new Date(params[0] as string)).toEqual(new Date(2020, 0, 5));
      expect(params[1]).toBe(1);
      expect(mockDb.execAsync).toHaveBeenCalledWith("PRAGMA user_version = 2");
    });

    it("skips migration when version is already 2", async () => {
      mockDb.getFirstAsync.mockResolvedValue({ user_version: 2 });

      await migrateDbIfNeeded(mockDb as any);

      expect(mockDb.execAsync).not.toHaveBeenCalled();
      expect(mockDb.runAsync).not.toHaveBeenCalled();
      expect(mockDb.getAllAsync).not.toHaveBeenCalled();
    });
  });
});
