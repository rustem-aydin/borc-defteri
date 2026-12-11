import { WeekNavigator } from "@/components/screens/main/WeekNavigator";
import { i18n } from "@/lib/i18n";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render } from "@testing-library/react-native";
import React from "react";

const weeklyLabel = (total: number, target: number) =>
  `${i18n.t("goals.weeklyGoal")} ${total} / ${target} ${i18n.t("home.dayNav.total")}`;

const baseProps = {
  selectedDate: new Date(2026, 11, 9),
  isToday: false,
  onPrevDay: jest.fn(),
  onNextDay: jest.fn(),
};

describe("WeekNavigator", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("shows the week total against daily × 7 when no weekly target is stored", async () => {
    await AsyncStorage.setItem("@target_daily", "5");

    const view = await render(
      <WeekNavigator {...baseProps} weekTotal={14} loading={false} />,
    );

    expect(
      await view.findByLabelText(weeklyLabel(14, 35)),
    ).toBeTruthy();
    expect(view.getByText(/14/)).toBeTruthy();
  });

  it("prefers the stored weekly target over daily × 7", async () => {
    await AsyncStorage.setItem("@target_daily", "5");
    await AsyncStorage.setItem("@target_weekly", "40");

    const view = await render(
      <WeekNavigator {...baseProps} weekTotal={20} loading={false} />,
    );

    expect(
      await view.findByLabelText(weeklyLabel(20, 40)),
    ).toBeTruthy();
  });

  it("does not silently raise a low stored weekly target to daily × 7", async () => {
    // Spec: kayıtlı haftalık hedef varsa o kullanılır.
    await AsyncStorage.setItem("@target_daily", "10");
    await AsyncStorage.setItem("@target_weekly", "20");

    const view = await render(
      <WeekNavigator {...baseProps} weekTotal={0} loading={false} />,
    );

    expect(
      await view.findByLabelText(weeklyLabel(0, 20)),
    ).toBeTruthy();
    expect(view.queryByLabelText(/\/ 70 /)).toBeNull();
  });

  it("renders a skeleton instead of '0 / 35' while the week data is pending", async () => {
    const view = await render(
      <WeekNavigator {...baseProps} weekTotal={0} loading={true} />,
    );

    // Kart hiçbir toplam/hedef basmaz: 0 / 35 yanlış anlık değeri görünmez.
    expect(view.queryByText(/\/ 35/)).toBeNull();
    expect(
      view.queryByText(new RegExp(String(i18n.t("goals.weeklyGoal")))),
    ).toBeNull();
    // İskelette gün seçimi de yok: veri gelmeden tarih/ilerleme bastırılmaz.
    expect(view.queryByText(/2026/)).toBeNull();
  });

  it("disables the next-day button on today", async () => {
    const view = await render(
      <WeekNavigator {...baseProps} isToday weekTotal={3} loading={false} />,
    );

    const next = await view.findByLabelText(i18n.t("home.dayNav.next"));
    expect(next.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(next);
    expect(baseProps.onNextDay).not.toHaveBeenCalled();
  });

  it("fires day navigation from the chevrons", async () => {
    const view = await render(
      <WeekNavigator {...baseProps} weekTotal={3} loading={false} />,
    );

    await fireEvent.press(await view.findByLabelText(i18n.t("home.dayNav.prev")));
    expect(baseProps.onPrevDay).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByLabelText(i18n.t("home.dayNav.next")));
    expect(baseProps.onNextDay).toHaveBeenCalledTimes(1);
  });

  it("shows a full progress bar once the target is reached", async () => {
    await AsyncStorage.setItem("@target_weekly", "35");

    const view = await render(
      <WeekNavigator {...baseProps} weekTotal={35} loading={false} />,
    );

    expect(
      await view.findByLabelText(weeklyLabel(35, 35)),
    ).toBeTruthy();
  });
});
