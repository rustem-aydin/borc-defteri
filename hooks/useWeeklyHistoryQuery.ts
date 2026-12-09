import { dayKey, fromDayKey, weekKeys } from "@/lib/date";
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

const FILLED_COLOR = "#059669";
const EMPTY_COLOR = "#bec9c8";

/** İstatistiği olmayan gün için grafikte görünen boş sütun verisi. */
export function createEmptyChartDatum(key: string): ChartDatum {
  const day = fromDayKey(key);
  const weekdayIdx = (day.getDay() + 6) % 7;
  const months = i18n.t("home.months") as string[];

  return {
    key,
    day: i18n.t(`diger.gunler.${weekdayIdx}`),
    dateLabel: `${day.getDate()} ${months[day.getMonth()]}`,
    val: "0",
    color: EMPTY_COLOR,
    segments: [],
  };
}

/**
 * Haftanın 7 anahtarını sırayla ChartDatum'a çevirir; veride bulunmayan
 * (gelecek ya da henüz gelmemiş) gün boş sütun olarak yer alır.
 */
export function buildWeekChartData(
  weekDayKeys: string[],
  chartData: ChartDatum[],
): ChartDatum[] {
  const byKey = new Map(chartData.map((item) => [item.key, item]));
  return weekDayKeys.map((key) => byKey.get(key) ?? createEmptyChartDatum(key));
}

export function useWeeklyHistoryQuery(selectedDate: Date) {
  const db = useSQLiteContext();
  // Yalnız seçili Pazartesi–Pazar haftası sorgulanır.
  const weekDayKeys = weekKeys(selectedDate);
  const startDate = fromDayKey(weekDayKeys[0]);
  const endDate = fromDayKey(weekDayKeys[6]);
  endDate.setHours(23, 59, 59, 999);

  return useQuery({
    // Hafta kimliği Pazartesi anahtarıdır: hafta içinde gezinmek yeniden sorgu açmaz.
    queryKey: ["weeklyHistory", weekDayKeys[0]],
    queryFn: async () => {
      const result = await db.getAllAsync<{
        tarih: string;
        islem: number;
        vakit_id: string;
      }>(
        "SELECT tarih, islem, vakit_id FROM history_logs WHERE tarih >= ? AND tarih <= ? AND islem < 0 ORDER BY tarih ASC;",
        [startDate.toISOString(), endDate.toISOString()],
      );

      const statsByKey = new Map(
        weekDayKeys.map((key) => [key, emptyDayStats()]),
      );

      result.forEach((log) => {
        const stats = statsByKey.get(dayKey(new Date(log.tarih)));
        if (!stats) return;

        const count = Math.abs(log.islem);
        stats.total += count;
        if ((VAKITLER as readonly string[]).includes(log.vakit_id)) {
          stats.vakit[log.vakit_id as Vakit] += count;
        }
      });

      const chartData = weekDayKeys.map((key) => {
        const stats = statsByKey.get(key)!;
        const base = createEmptyChartDatum(key);
        if (stats.total === 0) return base;

        const segments = VAKITLER.filter((v) => stats.vakit[v] > 0).map(
          (v) => ({ vakit: v, c: VAKITLER_COLORS[v], h: stats.vakit[v] }),
        );

        return {
          ...base,
          val: stats.total.toString(),
          color: FILLED_COLOR,
          segments,
        };
      });

      return { chartData };
    },
    placeholderData: keepPreviousData,
  });
}
