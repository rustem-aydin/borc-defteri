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
 * history_logs.tarih için yerel günün 12:00 zaman damgası.
 * ISO'ya çevrilip yeniden okunduğunda aynı yerel takvim gününe düşer.
 */
export function toLogTimestamp(date: Date): string {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    12,
    0,
    0,
  ).toISOString();
}

/**
 * history_logs.tarih değeri: bugünkü kayıt gerçek anı taşır (Geçmiş'te saat
 * ve aynı gün sırası doğru kalsın); geçmiş gün kaydı o günün yerel 12:00'ine
 * yazılır ki saat dilimi ne olursa olsun aynı takvim gününe düşsün.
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

/** Yerel gün anahtarı: YYYY-MM-DD. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Geçmiş listesi zaman etiketi: bugünkü kayıtta saat ("14:05"), geçmiş
 * günde yalnız tarih ("7 Aralık"). Geçmiş kayıtlar yerel 12:00'e
 * damgalandığı için saatleri anlamlı değildir.
 */
export function logTimeLabel(tarih: string, now: Date = new Date()): string {
  const d = new Date(tarih);
  if (dayKey(d) === dayKey(now)) {
    return d.toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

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

