import { SQLiteDatabase } from "expo-sqlite";
import { normalizeLogTimestamp } from "./date";
import { PRAYER_KEYS } from "./prayers";

export { PRAYER_KEYS };

export const DATABASE_VERSION = 2;

export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  let result = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  let currentDbVersion = result?.user_version ?? 0;

  if (currentDbVersion >= DATABASE_VERSION) {
    return;
  }

  if (currentDbVersion === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = 'wal';

      CREATE TABLE IF NOT EXISTS prayers (
        vakit_id TEXT PRIMARY KEY,
        kalan_sayi INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS history_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tarih TEXT NOT NULL,
        islem INTEGER NOT NULL,
        vakit_id TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_history_logs_tarih
ON history_logs (tarih);
CREATE INDEX IF NOT EXISTS idx_history_logs_vakit_id
ON history_logs (vakit_id);
    `);

    // Varsayılan vakitleri oluştur
    for (const key of PRAYER_KEYS) {
      await db.runAsync(
        "INSERT OR IGNORE INTO prayers (vakit_id, kalan_sayi) VALUES (?, ?)",
        [key, 0],
      );
    }

    currentDbVersion = 1;
    await db.execAsync("PRAGMA user_version = 1");
  }

  if (currentDbVersion === 1) {
    // Geçmiş kayıtlar eski sürümde yerel 12:00'ye damgalanmıştı; o günün
    // yerel 00:00'ine çekilir. Bugünün kayıtları gerçek saatini korur.
    const rows = await db.getAllAsync<{ id: number; tarih: string }>(
      "SELECT id, tarih FROM history_logs",
    );
    for (const row of rows ?? []) {
      const normalized = normalizeLogTimestamp(row.tarih);
      if (normalized !== row.tarih) {
        await db.runAsync(
          "UPDATE history_logs SET tarih = ? WHERE id = ?",
          [normalized, row.id],
        );
      }
    }

    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  }
}
