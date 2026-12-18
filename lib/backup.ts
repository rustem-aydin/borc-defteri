import type { SQLiteDatabase } from "expo-sqlite";
import { normalizeLogTimestamp } from "./date";

export interface BackupPrayer {
  vakit_id: string;
  kalan_sayi: number;
}

export interface BackupHistory {
  tarih: string;
  islem: number;
  vakit_id: string;
}

export interface BackupPayload {
  app: "borc-defteri";
  schemaVersion: 1;
  exportedAt: string;
  prayers: BackupPrayer[];
  history: BackupHistory[];
}

export interface RestoreResult {
  prayers: number;
  history: number;
}

const APP_NAME = "borc-defteri" as const;
const SCHEMA_VERSION = 1 as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    !Number.isNaN(Date.parse(value))
  );
}

function parsePrayer(value: unknown, index: number): BackupPrayer {
  if (!isObject(value)) {
    throw new Error(
      `Yedek geçersiz: prayers[${index}] bir nesne değil.`,
    );
  }

  const { vakit_id, kalan_sayi } = value;

  if (typeof vakit_id !== "string" || vakit_id.length === 0) {
    throw new Error(
      `Yedek geçersiz: prayers[${index}].vakit_id metin olmalı.`,
    );
  }
  if (
    typeof kalan_sayi !== "number" ||
    !Number.isInteger(kalan_sayi) ||
    kalan_sayi < 0
  ) {
    throw new Error(
      `Yedek geçersiz: prayers[${index}].kalan_sayi negatif olmayan tam sayı olmalı.`,
    );
  }

  return { vakit_id, kalan_sayi };
}

function parseHistory(value: unknown, index: number): BackupHistory {
  if (!isObject(value)) {
    throw new Error(`Yedek geçersiz: history[${index}] bir nesne değil.`);
  }

  const { tarih, islem, vakit_id } = value;

  if (!isIsoDate(tarih)) {
    throw new Error(
      `Yedek geçersiz: history[${index}].tarih geçerli bir tarih metni olmalı.`,
    );
  }
  if (typeof islem !== "number" || !Number.isInteger(islem)) {
    throw new Error(
      `Yedek geçersiz: history[${index}].islem tam sayı olmalı.`,
    );
  }
  if (typeof vakit_id !== "string" || vakit_id.length === 0) {
    throw new Error(
      `Yedek geçersiz: history[${index}].vakit_id metin olmalı.`,
    );
  }

  return { tarih, islem, vakit_id };
}

export async function buildBackup(db: SQLiteDatabase): Promise<BackupPayload> {
  const prayers = await db.getAllAsync<BackupPrayer>(
    "SELECT vakit_id, kalan_sayi FROM prayers",
  );
  const history = await db.getAllAsync<BackupHistory>(
    "SELECT tarih, islem, vakit_id FROM history_logs ORDER BY id",
  );

  return {
    app: APP_NAME,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    prayers: prayers.map(({ vakit_id, kalan_sayi }) => ({
      vakit_id,
      kalan_sayi,
    })),
    history: history.map(({ tarih, islem, vakit_id }) => ({
      tarih,
      islem,
      vakit_id,
    })),
  };
}

export function parseBackup(json: string): BackupPayload {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("Yedek dosyası okunamadı: geçerli bir JSON değil.");
  }

  if (!isObject(raw)) {
    throw new Error("Yedek geçersiz: kök değer bir nesne olmalı.");
  }
  if (raw.app !== APP_NAME) {
    throw new Error(
      "Yedek geçersiz: bu dosya Akıllı Kaza Namazı Rehberi yedeği değil.",
    );
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(
      `Yedek geçersiz: desteklenmeyen sürüm (${String(raw.schemaVersion)}).`,
    );
  }
  if (!isIsoDate(raw.exportedAt)) {
    throw new Error("Yedek geçersiz: exportedAt geçerli bir tarih olmalı.");
  }
  if (!Array.isArray(raw.prayers)) {
    throw new Error("Yedek geçersiz: prayers bir dizi olmalı.");
  }
  if (!Array.isArray(raw.history)) {
    throw new Error("Yedek geçersiz: history bir dizi olmalı.");
  }

  return {
    app: APP_NAME,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: raw.exportedAt,
    prayers: raw.prayers.map(parsePrayer),
    history: raw.history.map(parseHistory),
  };
}

export async function restoreBackup(
  db: SQLiteDatabase,
  payload: BackupPayload,
): Promise<RestoreResult> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM history_logs");
    await db.runAsync("DELETE FROM prayers");

    for (const prayer of payload.prayers) {
      await db.runAsync(
        "INSERT OR REPLACE INTO prayers (vakit_id, kalan_sayi) VALUES (?, ?)",
        [prayer.vakit_id, prayer.kalan_sayi],
      );
    }

    for (const log of payload.history) {
      await db.runAsync(
        "INSERT INTO history_logs (tarih, islem, vakit_id) VALUES (?, ?, ?)",
        [normalizeLogTimestamp(log.tarih), log.islem, log.vakit_id],
      );
    }
  });

  return {
    prayers: payload.prayers.length,
    history: payload.history.length,
  };
}
