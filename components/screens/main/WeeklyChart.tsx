import { useWeeklyHistoryQuery } from "@/hooks/useWeeklyHistoryQuery";
import { dayKey, fromDayKey } from "@/lib/date";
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

  // Kart ve çubuk aynı sorgudan beslenir: tek doğruluk kaynağı.
  const dayTotal = Number(
    data?.chartData.find((item) => item.key === selectedKey)?.val ?? 0,
  );

  return (
    <>
      <WeekNavigator
        selectedDate={selectedDate}
        dayTotal={dayTotal}
        isToday={selectedKey === todayKey}
        onPrevDay={onPrevDay}
        onNextDay={onNextDay}
      />
      <StackedBarChart
        data={data?.chartData ?? []}
        selectedKey={selectedKey}
        onSelectDay={(key) => onSelectDay(fromDayKey(key))}
      />
    </>
  );
}
