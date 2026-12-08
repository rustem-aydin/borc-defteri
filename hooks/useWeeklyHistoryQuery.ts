import { buildDayWindow, dayKey, eachDay, fromDayKey, weekKeys } from "@/lib/date";
import { i18n } from "@/lib/i18n";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSQLiteContext } from "expo-sqlite";

const VAKITLER = [
  "sabah",
  "ogle",
  "ikindi",
  "aksam",
  "yatsi",
  "vitir",
] as const;
type Vakit = (typeof VAKITLER)[number];

const VAKITLER_COLORS: Record<string, string> = {
  sabah: "#ecd4d3",
  ogle: "#fce474",
  ikindi: "#febe9b",
  aksam: "#db6165",
  yatsi: "#161a64",
  vitir: "#1d467f",
};

export type ChartSegment = { vakit: string; c: string; h: number };
export type ChartDatum = {
  /** Yerel gün anahtarı (YYYY-MM-DD): seçim bununla eşleşir. */
  key: string;
  /** Kısa gün etiketi (Pzt, Sal...). */
  day: string;
  /** Tooltip başlığı için "7 Aralık". */
  dateLabel: string;
  val: string;
  color: string;
  segments: ChartSegment[];
};

/**
 * Bir takvim günü için toplamları toplar. Gün, kaydın tarihinden YEREL
 * takvim gününe göre çıkarılır (UTC getDay() kullanılmaz).
 */
function emptyDayStats(): { total: number; vakit: Record<Vakit, number> } {
  return {
    total: 0,
    vakit: { sabah: 0, ogle: 0, ikindi: 0, aksam: 0, yatsi: 0, vitir: 0 },
  };
}

export function useWeeklyHistoryQuery(selectedDate: Date) {
  const db = useSQLiteContext();
  const { start, end } = buildDayWindow(selectedDate);
  // Seçili haftanın tamamı pencerede olsun: eski bir gün seçildiğinde pencere
  // o günde başlar ve haftanın ilk günleri eksik kalırdı.
  const weekStartKey = weekKeys(selectedDate)[0];
  const queryStart =
    weekStartKey < dayKey(start) ? fromDayKey(weekStartKey) : start;
  const startKey = dayKey(queryStart);
  const endKey = dayKey(end);

  return useQuery({
    // Pencere seçilen günle genişler; aynı pencerede gezinmek yeniden sorgu açmaz.
    queryKey: ["weeklyHistory", startKey, endKey],
    queryFn: async () => {
      const result = await db.getAllAsync<{
        tarih: string;
        islem: number;
        vakit_id: string;
      }>(
        "SELECT tarih, islem, vakit_id FROM history_logs WHERE tarih >= ? AND tarih <= ? AND islem < 0 ORDER BY tarih ASC;",
        [queryStart.toISOString(), end.toISOString()],
      );

      const days = eachDay(queryStart, end);
      const statsByKey = new Map(
        days.map((day) => [dayKey(day), emptyDayStats()]),
      );
      const months = i18n.t("home.months") as string[];

      result.forEach((log) => {
        const logDay = new Date(log.tarih);
        const stats = statsByKey.get(dayKey(logDay));
        if (!stats) return;

        const count = Math.abs(log.islem);
        stats.total += count;
        if ((VAKITLER as readonly string[]).includes(log.vakit_id)) {
          stats.vakit[log.vakit_id as Vakit] += count;
        }
      });

      const chartData: ChartDatum[] = days.map((day) => {
        const stats = statsByKey.get(dayKey(day))!;
        const weekdayIdx = (day.getDay() + 6) % 7;
        const segments = VAKITLER.filter((v) => stats.vakit[v] > 0).map(
          (v) => ({ vakit: v, c: VAKITLER_COLORS[v], h: stats.vakit[v] }),
        );

        return {
          key: dayKey(day),
          day: i18n.t(`diger.gunler.${weekdayIdx}`),
          dateLabel: `${day.getDate()} ${months[day.getMonth()]}`,
          val: stats.total.toString(),
          color: stats.total > 0 ? "#059669" : "#bec9c8",
          segments,
        };
      });

      return { chartData };
    },
    placeholderData: keepPreviousData,
  });
}
