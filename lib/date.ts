import { i18n } from "@/lib/i18n";

// Takvim günü yardımcıları. Tüm hesaplar YEREL güne göredir; UTC getDay()
// kullanılmaz. Gece yarısı = yerel 00:00.

const pad2 = (value: number) => String(value).padStart(2, "0");

/** Verilen anın yerel takvim gününün ilk anı (00:00). */
export function dayStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Yerel takvimde gün ekler/çıkarır; DST geçişlerinde de doğru günü verir. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * history_logs.tarih için yerel günün 00:00 zaman damgası.
 * ISO'ya çevrilip yerel olarak yeniden okunduğunda aynı takvim gününe düşer.
 */
export function toLogTimestamp(date: Date): string {
  return dayStart(date).toISOString();
}

/**
 * history_logs.tarih değeri: bugünkü kayıt gerçek anı taşır (Geçmiş'te saat
 * ve aynı gün sırası doğru kalsın); geçmiş gün kaydı o günün yerel 00:00'ine
 * yazılır. Böylece geçmiş değişikliğin saati o günün başlangıcı olur.
 */
export function resolveLogTimestamp(
  tarih?: Date,
  now: Date = new Date(),
): string {
  if (!tarih) return now.toISOString();
  return dayKey(tarih) === dayKey(now)
    ? now.toISOString()
    : toLogTimestamp(tarih);
}

/**
 * Eski sürümlerin yerel 12:00'ye damgaladığı kayıtları o günün yerel 00:00'ine
 * çeker. Gerçek saatle yazılmış kayıtlar (günü geçmiş olsa bile) korunur;
 * geçersiz metin olduğu gibi bırakılır.
 */
export function normalizeLogTimestamp(tarih: string): string {
  const date = new Date(tarih);
  if (Number.isNaN(date.getTime())) return tarih;
  const isLegacyNoon =
    date.getHours() === 12 &&
    date.getMinutes() === 0 &&
    date.getSeconds() === 0 &&
    date.getMilliseconds() === 0;
  return isLegacyNoon ? toLogTimestamp(date) : tarih;
}

/** Yerel gün anahtarı: YYYY-MM-DD. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Geçmiş listesi zaman etiketi: kaydın saklanan yerel saatini gösterir
 * ("14:05"). Geçmiş güne gezinerek yazılan kayıtlar 00:00 damgalıdır; gün
 * dönünce saklanan saat değişmez.
 */
export function logTimeLabel(tarih: string): string {
  const d = new Date(tarih);
  return d.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Geçmiş kayıt için takvim günü etiketi: "7 Aralık". */
export function logDateLabel(tarih: string): string {
  const d = new Date(tarih);
  const months = i18n.t("home.months") as string[];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

/** dayKey() çıktısını yerel günün ilk anına çevirir. */
export function fromDayKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Verilen günün içinde bulunduğu Pazartesi–Pazar haftasının yerel gün
 * anahtarları (7 adet, Pazartesi ilk). Hafta, seçili günün YEREL takvim
 * gününe göre belirlenir; gelecek günler de listede yer alır.
 */
export function weekKeys(date: Date): string[] {
  const weekdayIdx = (date.getDay() + 6) % 7;
  const monday = addDays(date, -weekdayIdx);
  return Array.from({ length: 7 }, (_, i) => dayKey(addDays(monday, i)));
}

