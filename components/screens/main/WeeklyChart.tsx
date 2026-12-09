import {
  buildWeekChartData,
  useWeeklyHistoryQuery,
} from "@/hooks/useWeeklyHistoryQuery";
import { dayKey, fromDayKey, weekKeys } from "@/lib/date";
import { StackedBarChart } from "./StackedBarChart";
import { WeekNavigator } from "./WeekNavigator";

interface Props {
  selectedDate: Date;
  onPrevDay: () => void;
  onNextDay: () => void;
  onSelectDay: (date: Date) => void;
}

export function WeeklyChart({
  selectedDate,
  onPrevDay,
  onNextDay,
  onSelectDay,
}: Props) {
  const { data } = useWeeklyHistoryQuery(selectedDate);
  const selectedKey = dayKey(selectedDate);
  const todayKey = dayKey(new Date());

  // Haftanın 7 günü her zaman görünür: istatistiği olmayan (gelecek) günler boş.
  const weekDayKeys = weekKeys(selectedDate);
  const chartData = buildWeekChartData(weekDayKeys, data?.chartData ?? []);
  // Haftalık toplam: 7 günün toplamı (veri yoksa o gün 0).
  const weekTotal = chartData.reduce(
    (sum, item) => sum + (Number(item.val) || 0),
    0,
  );

  return (
    <>
      <WeekNavigator
        selectedDate={selectedDate}
        weekTotal={weekTotal}
        isToday={selectedKey === todayKey}
        onPrevDay={onPrevDay}
        onNextDay={onNextDay}
      />
      <StackedBarChart
        data={chartData}
        selectedKey={selectedKey}
        onSelectDay={(key) => {
          // Gelecek gün seçilemez; bugünden sonraki sütunlar yalnız görünür.
          if (key <= todayKey) onSelectDay(fromDayKey(key));
        }}
      />
    </>
  );
}
