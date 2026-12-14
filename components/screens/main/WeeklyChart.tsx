import {
  buildWeekChartData,
  useWeeklyHistoryQuery,
} from "@/hooks/useWeeklyHistoryQuery";
import { dayKey, fromDayKey, weekKeys } from "@/lib/date";
import {
  isSelectableDayKey,
  isWeekPending,
  sumWeekTotal,
} from "@/lib/weeklyStats";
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
  const { data, isLoading, isPlaceholderData } =
    useWeeklyHistoryQuery(selectedDate);
  const selectedKey = dayKey(selectedDate);
  const todayKey = dayKey(new Date());

  // Haftanın 7 günü her zaman görünür: istatistiği olmayan (gelecek) günler boş.
  const weekDayKeys = weekKeys(selectedDate);
  const chartData = buildWeekChartData(weekDayKeys, data?.chartData ?? []);
  const weekTotal = sumWeekTotal(chartData);
  // Hafta sınırı geçilirken keepPreviousData eski haftanın satırlarını tutar;
  // o an toplam/çubuk "0" basmak yerine iskelet gösterilir.
  const pending = isWeekPending(isLoading, isPlaceholderData);

  return (
    <>
      <WeekNavigator
        selectedDate={selectedDate}
        weekTotal={weekTotal}
        isToday={selectedKey === todayKey}
        onPrevDay={onPrevDay}
        onNextDay={onNextDay}
        loading={pending}
      />
      <StackedBarChart
        data={chartData}
        selectedKey={selectedKey}
        loading={pending}
        onSelectDay={(key) => {
          // Gelecek gün seçilemez; bugünden sonraki sütunlar yalnız görünür.
          if (isSelectableDayKey(key, todayKey)) {
            onSelectDay(fromDayKey(key));
          }
        }}
      />
    </>
  );
}
