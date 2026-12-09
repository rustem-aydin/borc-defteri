// components/screens/main/HomeScreen.tsx
import { EmptyState } from "@/components/screens/main/EmptyState";
import HomeContent from "@/components/screens/main/HomeContent";
import { HomeHeader } from "@/components/screens/main/HomeHeader";
import { HomeSkeleton } from "@/components/screens/main/HomeSkeleton";
import { makeStyles } from "@/hooks/make-styles";
import { useMadhab } from "@/hooks/useMadhab";
import { usePrayersQuery } from "@/hooks/usePrayersQuery";
import { addDays, dayStart } from "@/lib/date";
import { useTheme } from "@/lib/ThemeContext";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  const styles = useStyles();
  const { isDark } = useTheme();
  const { data, isLoading } = usePrayersQuery();
  const { madhab } = useMadhab();
  // Şafii'de vitir sünnet olduğu için toplam borca katılmaz.
  const totalDebt = useMemo(() => {
    const rows = data?.prayers ?? [];
    return rows.reduce(
      (acc, row) =>
        madhab === "safii" && row.vakit_id === "vitir"
          ? acc
          : acc + row.kalan_sayi,
      0,
    );
  }, [data, madhab]);

  // Seçili gün yerel gece yarısıdır; varsayılan bugün.
  const [selectedDate, setSelectedDate] = useState(() => dayStart(new Date()));

  const handlePrevDay = useCallback(() => {
    setSelectedDate((date) => addDays(date, -1));
  }, []);

  const handleNextDay = useCallback(() => {
    setSelectedDate((date) => {
      const today = dayStart(new Date());
      const next = addDays(date, 1);
      // Gelecek gün seçilemez: bugünden ileri gitmek no-op.
      return next > today ? date : next;
    });
  }, []);

  const handleSelectDay = useCallback((date: Date) => {
    setSelectedDate(dayStart(date));
  }, []);

  const handleCalculatePress = useCallback(() => {
    router.push("/calculate");
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <HomeHeader />

      {isLoading ? (
        <HomeSkeleton />
      ) : totalDebt === 0 ? (
        <EmptyState onPressCalculate={handleCalculatePress} />
      ) : (
        <HomeContent
          selectedDate={selectedDate}
          onPrevDay={handlePrevDay}
          onNextDay={handleNextDay}
          onSelectDay={handleSelectDay}
        />
      )}
      <View style={styles.blobTopRight} pointerEvents="none" />
      <View style={styles.blobBottomLeft} pointerEvents="none" />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((C) => ({
  container: {
    flex: 1,
    backgroundColor: C.surface,
  },
  blobTopRight: {
    position: "absolute",
    top: 80,
    right: -120,
    width: 320,
    height: 320,
    borderRadius: 999,
    backgroundColor: "rgba(162,240,238,0.12)",
    zIndex: -1,
  },
  blobBottomLeft: {
    position: "absolute",
    bottom: -120,
    left: -120,
    width: 320,
    height: 320,
    borderRadius: 999,
    backgroundColor: "rgba(205,232,231,0.12)",
    zIndex: -1,
  },
}));
