// Ana ekran haftalık kartının saf hesapları: bileşenden bağımsız, test edilebilir.

export const DEFAULT_WEEKLY_TARGET = 35;

/** Grafiğin sağında bırakılan nefes payı (px). */
export const CHART_RIGHT_PADDING = 10;

/**
 * Haftalık hedef: kayıtlı haftalık hedef varsa o; yoksa günlük hedefin 7 katı;
 * günlük hedef de yoksa varsayılan 35.
 */
export function resolveWeeklyTarget(
  storedDaily: string | null,
  storedWeekly: string | null,
): number {
  const daily = storedDaily ? Number(storedDaily) || 0 : 0;
  const weekly = storedWeekly ? Number(storedWeekly) : 0;

  if (Number.isFinite(weekly) && weekly > 0) return weekly;
  return daily > 0 ? daily * 7 : DEFAULT_WEEKLY_TARGET;
}

/** Haftalık ilerleme yüzdesi; hedef 0/geçersizse 0, üst sınır 100. */
export function weekProgressPercent(total: number, target: number): number {
  const safeTotal = Number(total) || 0;
  if (!Number.isFinite(target) || target <= 0) return 0;
  return Math.min(Math.max((safeTotal / target) * 100, 0), 100);
}

/** Grafikteki 7 sütunun toplamı (val string taşır, boş gün 0). */
export function sumWeekTotal(
  data: readonly { val: string | number }[],
): number {
  return data.reduce((sum, item) => sum + (Number(item.val) || 0), 0);
}

/** Gelecek gün seçilemez; anahtar karşılaştırması YYYY-MM-DD sıralıdır. */
export function isSelectableDayKey(key: string, todayKey: string): boolean {
  return key <= todayKey;
}

/**
 * Hafta verisi hazır değilken (ilk yükleme ya da hafta sınırı geçişinde
 * keepPreviousData ile eski haftanın satırları) iskelet gösterilir.
 */
export function isWeekPending(
  isLoading: boolean,
  isPlaceholderData: boolean,
): boolean {
  return isLoading || isPlaceholderData;
}

/** Ölçülen grafik genişliğini yedi sütuna eşit dağıtır. */
export function chartColumnWidth(chartWidth: number, count: number): number {
  if (!(chartWidth > 0) || count <= 0) return 0;
  return (chartWidth - CHART_RIGHT_PADDING) / count;
}
