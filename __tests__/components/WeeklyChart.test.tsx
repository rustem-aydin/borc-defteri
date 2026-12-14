import { WeeklyChart } from "@/components/screens/main/WeeklyChart";
import { createEmptyChartDatum } from "@/hooks/useWeeklyHistoryQuery";
import { i18n } from "@/lib/i18n";
import { weekKeys } from "@/lib/date";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render } from "@testing-library/react-native";
import React from "react";

const mockWeekly = jest.fn();
jest.mock("@/hooks/useWeeklyHistoryQuery", () => ({
  ...jest.requireActual("@/hooks/useWeeklyHistoryQuery"),
  useWeeklyHistoryQuery: (date: Date) => mockWeekly(date),
}));

const weeklyLabel = (total: number, target: number) =>
  `${i18n.t("goals.weeklyGoal")} ${total} / ${target} ${i18n.t("home.dayNav.total")}`;

const handlers = {
  onPrevDay: jest.fn(),
  onNextDay: jest.fn(),
  onSelectDay: jest.fn(),
};

const today = new Date(2026, 11, 9); // Çarşamba

function weekData(selected: Date, fills: Record<number, number>) {
  const keys = weekKeys(selected);
  return {
    chartData: keys.map((key, idx) => {
      const base = createEmptyChartDatum(key);
      const value = fills[idx] ?? 0;
      return value > 0
        ? {
            ...base,
            val: String(value),
            color: "#059669",
            segments: [{ vakit: "sabah", c: "#ecd4d3", h: value }],
          }
        : base;
    }),
  };
}

function renderChart(overrides: Partial<{
  isLoading: boolean;
  isPlaceholderData: boolean;
  data: unknown;
}> = {}) {
  mockWeekly.mockReturnValue({
    data: undefined,
    isLoading: false,
    isPlaceholderData: false,
    ...overrides,
  });
  return render(
    <WeeklyChart
      selectedDate={today}
      onPrevDay={handlers.onPrevDay}
      onNextDay={handlers.onNextDay}
      onSelectDay={handlers.onSelectDay}
    />,
  );
}

describe("WeeklyChart", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useFakeTimers({ now: today });
    await AsyncStorage.clear();
    await AsyncStorage.setItem("@target_weekly", "35");
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows the week total and target from the same data as the bars", async () => {
    const view = await renderChart({ data: weekData(today, { 1: 3, 2: 2 }) });

    expect(await view.findByLabelText(weeklyLabel(5, 35))).toBeTruthy();
    expect(view.queryByTestId("weekly-chart-skeleton")).toBeNull();
  });

  it("shows a skeleton instead of '0 / 35' on first load", async () => {
    const view = await renderChart({ isLoading: true });

    expect(view.queryByText(/\/ 35/)).toBeNull();
    expect(await view.findByTestId("weekly-chart-skeleton")).toBeTruthy();
  });

  it("does not fall back to 0 while the previous week's rows are still shown", async () => {
    // Hafta sınırı geçişi: keepPreviousData eski haftayı tutar, yeni anahtarlar boş.
    const previousWeek = new Date(2026, 11, 2);
    const view = await renderChart({
      data: weekData(previousWeek, { 0: 4 }),
      isPlaceholderData: true,
    });

    // Eski haftanın 4'ü yeni haftanın toplamı gibi gösterilmez.
    expect(view.queryByLabelText(weeklyLabel(4, 35))).toBeNull();
    expect(view.queryByLabelText(weeklyLabel(0, 35))).toBeNull();
    expect(await view.findByTestId("weekly-chart-skeleton")).toBeTruthy();
  });

  it("replaces the skeleton with the real total once the new week arrives", async () => {
    const view = await renderChart({ isLoading: true });
    expect(await view.findByTestId("weekly-chart-skeleton")).toBeTruthy();

    mockWeekly.mockReturnValue({
      data: weekData(today, { 0: 7 }),
      isLoading: false,
      isPlaceholderData: false,
    });
    await view.rerender(
      <WeeklyChart
        selectedDate={today}
        onPrevDay={handlers.onPrevDay}
        onNextDay={handlers.onNextDay}
        onSelectDay={handlers.onSelectDay}
      />,
    );

    expect(await view.findByLabelText(weeklyLabel(7, 35))).toBeTruthy();
    expect(view.queryByTestId("weekly-chart-skeleton")).toBeNull();
  });

  it("ignores taps on future days", async () => {
    const view = await renderChart({ data: weekData(today, {}) });

    // Cumartesi ve Pazar bugünden (Çarşamba) sonra gelir.
    const saturday = await view.findByLabelText(
      createEmptyChartDatum(weekKeys(today)[5]).dateLabel,
    );
    await fireEvent.press(saturday);

    expect(handlers.onSelectDay).not.toHaveBeenCalled();
  });

  it("selects a past day inside the week", async () => {
    const view = await renderChart({ data: weekData(today, {}) });

    const monday = await view.findByLabelText(
      createEmptyChartDatum(weekKeys(today)[0]).dateLabel,
    );
    await fireEvent.press(monday);

    expect(handlers.onSelectDay).toHaveBeenCalledTimes(1);
    expect(handlers.onSelectDay.mock.calls[0][0].getDate()).toBe(7);
  });
});
