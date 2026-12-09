// Takvim günü yardımcıları. Tüm hesaplar YEREL güne göredir; UTC getDay()
// kullanılmaz. Gece yarısı = yerel 00:00, kayıt saati = yerel 12:00.

export const DAY_WINDOW_LENGTH = 30;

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

/** Yerel gün anahtarı: YYYY-MM-DD. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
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

/** Verilen gün anahtarının ait olduğu haftanın Pazartesi anahtarı. */
export function weekStartKeyOf(key: string): string {
  return weekKeys(fromDayKey(key))[0];
}

/** Verilen gün anahtarının ait olduğu haftanın Perşembe (orta gün) anahtarı. */
export function weekCenterKeyOf(key: string): string {
  return weekKeys(fromDayKey(key))[3];
}

export interface DayWindow {
  /** Yerel gece yarısı (dahil). */
  start: Date;
  /** Bugünün yerel son anı (dahil). */
  end: Date;
}

/**
 * Grafik penceresi: en az son 30 gün (bugün dahil), seçilen gün daha eskiyse
 * pencere seçilen güne kadar uzar. Gelecek gün asla pencereye girmez.
 */
export function buildDayWindow(
  selectedDate: Date,
  today: Date = new Date(),
): DayWindow {
  const todayStart = dayStart(today);
  const selectedStart = dayStart(selectedDate);
  // Gelecek seçim bugüne çekilir: yarın ne sorguda ne grafikte görünür.
  const clampedSelected =
    selectedStart > todayStart ? todayStart : selectedStart;
  const defaultStart = addDays(todayStart, -(DAY_WINDOW_LENGTH - 1));
  const start = clampedSelected < defaultStart ? clampedSelected : defaultStart;
  const end = new Date(
    todayStart.getFullYear(),
    todayStart.getMonth(),
    todayStart.getDate(),
    23,
    59,
    59,
    999,
  );

  return { start, end };
}

/** start..end arasındaki her yerel takvim günü (ikisi de dahil). */
export function eachDay(start: Date, end: Date): Date[] {
  const days: Date[] = [];
  const last = dayStart(end);
  let cursor = dayStart(start);

  while (cursor <= last) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return days;
}

/**
 * Seçili günü yatay kaydırmada tam ortaya getiren scrollTo x değeri.
 *
 * İçerik iki yandan `viewportWidth/2 - columnWidth/2` kadar dolguludur; bu
 * dolgu ilk ve son günün ortalanabilmesini sağlar. Dolgu scroll koordinatına
 * eklendiği için merkez hesabı `index * columnWidth`e sadeleşir.
 * Sonuç [0, (dayCount-1)*columnWidth] aralığına kırpılır.
 */
export function centerOffset(
  index: number,
  columnWidth: number,
  viewportWidth: number,
  dayCount: number = Number.POSITIVE_INFINITY,
): number {
  const padding = Math.max(0, viewportWidth / 2 - columnWidth / 2);
  const raw = index * columnWidth + padding - viewportWidth / 2 + columnWidth / 2;
  const maxScroll = Number.isFinite(dayCount)
    ? Math.max(0, (dayCount - 1) * columnWidth)
    : Number.POSITIVE_INFINITY;

  return Math.min(Math.max(raw, 0), maxScroll);
}
