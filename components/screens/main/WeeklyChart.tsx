import { useWeeklyHistoryQuery } from "@/hooks/useWeeklyHistoryQuery";
import {
  dayKey,
  fromDayKey,
  weekCenterKeyOf,
  weekKeys,
  weekStartKeyOf,
} from "@/lib/date";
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
  // Grafik yalnızca bu iki anahtar değiştiğinde (hafta sınırı) kayar.
  const weekStartKey = weekStartKeyOf(selectedKey);
  const weekCenterKey = weekCenterKeyOf(selectedKey);

  // Seçili günün Pazartesi–Pazar haftası: gelecek günler veride zaten 0.
  const weekKeySet = new Set(weekKeys(selectedDate));
  const weekTotal = data
    ? data.chartData.reduce(
        (sum, item) =>
          weekKeySet.has(item.key) ? sum + (Number(item.val) || 0) : sum,
        0,
      )
    : 0;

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
        data={data?.chartData ?? []}
        selectedKey={selectedKey}
        weekStartKey={weekStartKey}
        weekCenterKey={weekCenterKey}
        onSelectDay={(key) => onSelectDay(fromDayKey(key))}
      />
    </>
  );
}
