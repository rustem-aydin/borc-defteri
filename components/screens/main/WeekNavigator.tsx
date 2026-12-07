import { makeStyles } from "@/hooks/make-styles";
import { i18n } from "@/lib/i18n";
import { useTheme } from "@/lib/ThemeContext";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import {
  Animated,
  DeviceEventEmitter,
  Easing,
  StyleProp,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";

interface WeekNavigatorProps {
  selectedDate: Date;
  /** Seçili günün kaza toplamı (grafikle aynı kaynaktan). */
  dayTotal: number;
  isToday: boolean;
  onPrevDay: () => void;
  onNextDay: () => void;
  loading?: boolean;
}

const DEFAULT_DAILY_TARGET = 5;

function SkeletonPulse({ style }: { style: StyleProp<ViewStyle> }) {
  const [opacity] = useState(() => new Animated.Value(0.3));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 800,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return <Animated.View style={[style, { opacity }]} />;
}

/** "7 Aralık 2026, Pazar" — ay/gün adları i18n'den, gün Pazartesi tabanlı. */
function formatSelectedDay(date: Date): string {
  const months = i18n.t("home.months") as string[];
  const dayNames = i18n.t("home.dayNames") as string[];
  const weekdayIdx = (date.getDay() + 6) % 7;

  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${dayNames[weekdayIdx]}`;
}

export function WeekNavigator({
  selectedDate,
  dayTotal,
  isToday,
  onPrevDay,
  onNextDay,
  loading = false,
}: WeekNavigatorProps) {
  const styles = useStyles();
  const { colors: C } = useTheme();
  const [dailyTarget, setDailyTarget] = useState<number>(DEFAULT_DAILY_TARGET);

  useEffect(() => {
    const fetchTarget = async () => {
      try {
        const storedDaily = await AsyncStorage.getItem("@target_daily");
        setDailyTarget(
          storedDaily ? Number(storedDaily) || DEFAULT_DAILY_TARGET : DEFAULT_DAILY_TARGET,
        );
      } catch (error) {
        console.log("Hedef çekilemedi:", error);
      }
    };

    fetchTarget();

    const subscription = DeviceEventEmitter.addListener("TargetUpdated", () => {
      fetchTarget();
    });

    return () => {
      subscription.remove();
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.card}>
        <View style={styles.dateRow}>
          <SkeletonPulse style={styles.skeletonIcon} />
          <View style={{ alignItems: "center", gap: 8 }}>
            <SkeletonPulse style={styles.skeletonDate} />
            <SkeletonPulse style={styles.skeletonSubtitle} />
          </View>
          <SkeletonPulse style={styles.skeletonIcon} />
        </View>
        <View style={styles.progressContainer}>
          <SkeletonPulse style={styles.skeletonProgress} />
        </View>
      </View>
    );
  }

  const safeTotal = Number(dayTotal) || 0;
  const isTargetReached = safeTotal >= dailyTarget;
  const progressPercent =
    dailyTarget > 0
      ? Math.round(Math.min((safeTotal / dailyTarget) * 100, 100))
      : 0;

  return (
    <View style={styles.card}>
      <View style={styles.dateRow}>
        <TouchableOpacity
          style={styles.iconBtnSmall}
          onPress={onPrevDay}
          accessibilityRole="button"
          accessibilityLabel={i18n.t("home.dayNav.prev")}
          hitSlop={8}
        >
          <MaterialIcons name="chevron-left" size={28} color={C.primary} />
        </TouchableOpacity>

        <View style={{ alignItems: "center" }}>
          <Text style={styles.dateText}>{formatSelectedDay(selectedDate)}</Text>
          <Text style={styles.dateSubtitle}>
            {i18n.t("home.dayNav.label")}{" "}
            <Text
              style={isTargetReached ? styles.textSuccess : styles.textNormal}
            >
              {safeTotal}
            </Text>
            / {dailyTarget} {i18n.t("home.dayNav.total")}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.iconBtnSmall}
          onPress={onNextDay}
          disabled={isToday}
          accessibilityRole="button"
          accessibilityLabel={i18n.t("home.dayNav.next")}
          accessibilityState={{ disabled: isToday }}
          hitSlop={8}
        >
          <MaterialIcons
            name="chevron-right"
            size={28}
            color={isToday ? C.outlineVariant : C.primary}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.progressContainer}>
        <View style={styles.progressBg}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progressPercent}%`,
                backgroundColor: isTargetReached ? C.tertiary : C.primary,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  card: {
    backgroundColor: C.surfaceContainerLowest,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: C.outlineVariant,
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    marginBottom: 8,
  },
  dateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dateText: {
    fontSize: 18,
    fontWeight: "600",
    color: C.onSurfaceVariant,
  },
  dateSubtitle: {
    fontSize: 11,
    fontWeight: "700",
    color: C.secondary,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  textNormal: {
    color: C.secondary,
  },
  textSuccess: {
    color: C.tertiary,
    fontSize: 12,
  },
  iconBtnSmall: {
    padding: 4,
  },
  progressContainer: {
    marginTop: 12,
    paddingHorizontal: 8,
  },
  progressBg: {
    height: 6,
    backgroundColor: C.surfaceContainer,
    borderRadius: 10,
    width: "100%",
  },
  progressFill: {
    height: "100%",
    borderRadius: 10,
  },
  // Skeleton styles
  skeletonIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.surfaceContainerHigh,
  },
  skeletonDate: {
    width: 140,
    height: 22,
    borderRadius: 6,
    backgroundColor: C.surfaceContainerHigh,
  },
  skeletonSubtitle: {
    width: 100,
    height: 14,
    borderRadius: 4,
    backgroundColor: C.surfaceContainerHigh,
  },
  skeletonProgress: {
    height: 6,
    borderRadius: 10,
    width: "100%",
    backgroundColor: C.surfaceContainerHigh,
  },
}));
