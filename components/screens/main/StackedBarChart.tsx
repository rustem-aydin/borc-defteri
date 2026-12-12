import { makeStyles } from "@/hooks/make-styles";
import { chartColumnWidth } from "@/lib/weeklyStats";
import { i18n } from "@/lib/i18n";
import { useTheme } from "@/lib/ThemeContext";
import type { ChartDatum } from "@/hooks/useWeeklyHistoryQuery";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useRef, useState } from "react";
import {
  DeviceEventEmitter,
  LayoutChangeEvent,
  Modal,
  Pressable,
  Text,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import Animated, {
  useAnimatedProps,
  withTiming,
} from "react-native-reanimated";
import Svg, { G, Line, Rect, Text as SvgText } from "react-native-svg";

const AnimatedRect = Animated.createAnimatedComponent(Rect);

type ViewInstance = React.ComponentRef<typeof View>;

const TOOLTIP_WIDTH = 160;
const TOOLTIP_GAP = 6;

/** Solda sabit duran eksen şeridi (değer etiketleri). */
const AXIS_WIDTH = 36;
const CHART_HEIGHT = 220;
const PADDING_TOP = 24;
const PADDING_BOTTOM = 40;
const PADDING_RIGHT = 10;
const SELECTION_INSET = 4;
/** Ölçüm gelmeden önceki render için makul grafik alanı genişliği. */
const FALLBACK_CHART_WIDTH = 280;

// ─── Tooltip Modal ──────────────────────────────────────────────────────────
function TooltipModal({
  visible,
  anchor,
  item,
  onClose,
}: {
  visible: boolean;
  anchor: { x: number; y: number; width: number; height: number } | null;
  item: ChartDatum | null;
  onClose: () => void;
}) {
  const styles = useStyles();

  if (!visible || !anchor || !item) return null;

  const tooltipTop = anchor.y + anchor.height + TOOLTIP_GAP;
  const tooltipLeft = anchor.x + anchor.width / 2 - TOOLTIP_WIDTH / 2;
  const safeLeft = Math.max(8, tooltipLeft);

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={{ flex: 1 }}>
          <View
            style={[
              styles.tooltipBox,
              {
                position: "absolute",
                width: TOOLTIP_WIDTH,
                top: tooltipTop,
                left: safeLeft,
              },
            ]}
          >
            <View style={styles.popoverHeader}>
              <Text style={styles.popoverTitle}>
                {item.dateLabel} {i18n.t("home.barChart.detaylari")}
              </Text>
            </View>
            {item.segments.map((seg, idx) => (
              <View key={idx} style={styles.popoverRow}>
                <View style={[styles.dot, { backgroundColor: seg.c }]} />
                <Text style={styles.popoverLabel}>
                  {
                    (i18n.t("diger.vakitler") as unknown as Record<string, string>)[
                      seg.vakit
                    ]
                  }
                </Text>
                <Text style={styles.popoverValue}>
                  {seg.h} {i18n.t("diger.vakit")}
                </Text>
              </View>
            ))}
            <View style={styles.popoverFooter}>
              <Text style={styles.totalText}>
                {i18n.t("diger.toplam")}: {item.val} {i18n.t("diger.vakit")}
              </Text>
            </View>
          </View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

// ─── Ana Bileşen ────────────────────────────────────────────────────────────
interface StackedBarChartProps {
  data: ChartDatum[];
  /** Seçili yerel gün anahtarı (YYYY-MM-DD). */
  selectedKey: string;
  onSelectDay: (key: string) => void;
  /** Hafta verisi hazır değilken çubuk yerine iskelet gösterilir. */
  loading?: boolean;
}

export function StackedBarChart({
  data,
  selectedKey,
  onSelectDay,
  loading = false,
}: StackedBarChartProps) {
  const styles = useStyles();
  const { colors: C } = useTheme();
  // Grafik satırının ölçülen genişliği: 7 sütun eşit dağılsın, biri kesilmesin.
  const [rowWidth, setRowWidth] = useState(0);

  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [dailyTarget, setDailyTarget] = useState<number>(5);
  const [tooltipAnchor, setTooltipAnchor] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [tooltipItem, setTooltipItem] = useState<ChartDatum | null>(null);

  useEffect(() => {
    const fetchDailyTarget = async () => {
      try {
        const storedDaily = await AsyncStorage.getItem("@target_daily");
        if (storedDaily) {
          setDailyTarget(Number(storedDaily));
        }
      } catch (error) {
        console.log(i18n.t("home.barChart.error"), error);
      }
    };

    fetchDailyTarget();

    const subscription = DeviceEventEmitter.addListener("TargetUpdated", () => {
      fetchDailyTarget();
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const measuredChartWidth = rowWidth > 0 ? rowWidth - AXIS_WIDTH : 0;
  const chartWidth =
    measuredChartWidth > 0 ? measuredChartWidth : FALLBACK_CHART_WIDTH;
  // Sütunlar ölçülen alana eşit dağılır; sağda küçük bir nefes payı kalır.
  const columnWidth = chartColumnWidth(chartWidth, data.length);
  const chartHeight = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;
  const bottomY = PADDING_TOP + chartHeight;

  const handleRowLayout = (event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    if (width > 0 && Math.abs(width - rowWidth) > 0.5) setRowWidth(width);
  };

  const handleOpen = (
    ref: React.RefObject<ViewInstance | null>,
    item: ChartDatum,
  ) => {
    ref.current?.measureInWindow((x, y, w, h) => {
      setTooltipAnchor({ x, y, width: w, height: h });
      setTooltipItem(item);
      setTooltipVisible(true);
    });
  };

  if (loading) {
    // Hafta verisi hazır değil (ilk yükleme / hafta sınırı geçişi): boş çubuk
    // yerine iskelet çizilir, böylece kart bir an "0" göstermez.
    return (
      <View style={styles.card}>
        <View
          style={[styles.chartRow, styles.skeletonRow]}
          onLayout={handleRowLayout}
          testID="weekly-chart-skeleton"
        >
          {Array.from({ length: 7 }, (_, i) => (
            <View key={i} style={styles.skeletonColumn}>
              <View style={styles.skeletonBar} />
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (data.length === 0) return null;

  const actualMaxVakit = Math.max(
    0,
    ...data.map((item) =>
      item.segments.reduce((sum, seg) => sum + seg.h, 0),
    ),
  );
  const maxAxisValue = Math.max(actualMaxVakit, dailyTarget);
  const yDomain = Math.max(6, Math.ceil(maxAxisValue / 2) * 2);
  const targetYPos = bottomY - (dailyTarget / yDomain) * chartHeight;
  const gridRatios = [0, 0.5, 1];
  const axisTickY = (ratio: number) =>
    bottomY - ((yDomain * ratio) / yDomain) * chartHeight;

  return (
    <>
      <View style={styles.card}>
        <View style={styles.chartRow} onLayout={handleRowLayout}>
          <View style={styles.axisColumn}>
            {gridRatios.map((ratio, i) => {
              const val = yDomain * ratio;
              const isCloseToTarget =
                Math.abs(val - dailyTarget) <= yDomain * 0.15;
              return (
                <Text
                  key={`tick-${i}`}
                  style={[
                    styles.axisLabel,
                    { top: axisTickY(ratio) - 7 },
                    isCloseToTarget && styles.axisLabelHidden,
                  ]}
                >
                  {Math.round(val)}
                </Text>
              );
            })}
            <Text
              style={[styles.axisTargetLabel, { top: targetYPos - 7 }]}
            >
              {dailyTarget}
            </Text>
            <Text
              style={[styles.axisTargetCaption, { top: targetYPos - 20 }]}
              numberOfLines={1}
            >
              {i18n.t("home.barChart.target")}
            </Text>
          </View>

          <View style={{ width: chartWidth }}>
              <Svg width={chartWidth} height={CHART_HEIGHT}>
                <G>
                  {gridRatios.map((ratio, i) => {
                    const yPos = axisTickY(ratio);
                    return (
                      <Line
                        key={`grid-${i}`}
                        x1={0}
                        y1={yPos}
                        x2={chartWidth - PADDING_RIGHT}
                        y2={yPos}
                        stroke={C.outlineVariant}
                      />
                    );
                  })}
                </G>

                <G>
                  <Line
                    x1={0}
                    y1={targetYPos}
                    x2={chartWidth - PADDING_RIGHT}
                    y2={targetYPos}
                    stroke={C.tertiary}
                    strokeWidth={1.5}
                    strokeDasharray="4,4"
                  />
                </G>

                {data.map((item, itemIndex) => {
                  const isSelected = item.key === selectedKey;
                  const columnX = itemIndex * columnWidth;
                  const barX = columnX + columnWidth * 0.22;
                  const barWidth = columnWidth * 0.56;
                  let cumulativeHeight = 0;

                  const totalVakit = item.segments.reduce(
                    (sum, seg) => sum + seg.h,
                    0,
                  );
                  const totalBarHeight = (totalVakit / yDomain) * chartHeight;
                  const topLabelY = bottomY - totalBarHeight - 6;

                  return (
                    <G key={`bar-${item.key}`}>
                      {isSelected && (
                        <G>
                          <Rect
                            x={columnX + SELECTION_INSET / 2}
                            y={PADDING_TOP - 6}
                            width={columnWidth - SELECTION_INSET}
                            height={chartHeight + PADDING_BOTTOM + 2}
                            rx={10}
                            fill={C.primary}
                            opacity={0.08}
                          />
                          <Rect
                            x={columnX + SELECTION_INSET / 2}
                            y={PADDING_TOP - 6}
                            width={columnWidth - SELECTION_INSET}
                            height={chartHeight + PADDING_BOTTOM + 2}
                            rx={10}
                            fill="none"
                            stroke={C.primary}
                            strokeWidth={2}
                          />
                        </G>
                      )}

                      {item.segments.map((seg, idx) => {
                        const segmentHeight =
                          (seg.h / yDomain) * chartHeight;
                        const currentCumulative = cumulativeHeight;
                        cumulativeHeight += segmentHeight;
                        return (
                          <AnimatedSegment
                            key={`seg-${idx}`}
                            x={barX}
                            barWidth={barWidth}
                            color={seg.c}
                            targetHeight={segmentHeight}
                            targetCumulativeHeight={currentCumulative}
                            bottomY={bottomY}
                            isTop={idx === item.segments.length - 1}
                          />
                        );
                      })}

                      {totalVakit === 0 && (
                        <Rect
                          x={barX}
                          y={bottomY - 2}
                          width={barWidth}
                          height={2}
                          rx={1}
                          fill={C.outlineVariant}
                        />
                      )}

                      {totalVakit > 0 && (
                        <SvgText
                          x={barX + barWidth / 2}
                          y={topLabelY}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight="800"
                          fill={C.primary}
                        >
                          {item.val}
                        </SvgText>
                      )}

                      <SvgText
                        x={columnX + columnWidth / 2}
                        y={CHART_HEIGHT - 15}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={isSelected ? "900" : "700"}
                        fill={isSelected ? C.primary : C.outline}
                      >
                        {item.day}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>

              <View
                style={[
                  styles.overlay,
                  { height: chartHeight, top: PADDING_TOP },
                ]}
                pointerEvents="box-none"
              >
                {data.map((item, index) => (
                  <BarTrigger
                    key={`trigger-${item.key}`}
                    item={item}
                    index={index}
                    columnWidth={columnWidth}
                    isSelected={item.key === selectedKey}
                    onPress={(ref) => {
                      if (item.key !== selectedKey) onSelectDay(item.key);
                      handleOpen(ref, item);
                    }}
                  />
                ))}
              </View>
            </View>
        </View>
      </View>

      <TooltipModal
        visible={tooltipVisible}
        anchor={tooltipAnchor}
        item={tooltipItem}
        onClose={() => setTooltipVisible(false)}
      />
    </>
  );
}

// ─── Bar Tetikleyici ────────────────────────────────────────────────────────
function BarTrigger({
  item,
  index,
  columnWidth,
  isSelected,
  onPress,
}: {
  item: ChartDatum;
  index: number;
  columnWidth: number;
  isSelected: boolean;
  onPress: (ref: React.RefObject<ViewInstance | null>) => void;
}) {
  const ref = useRef<ViewInstance | null>(null);
  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        position: "absolute",
        left: index * columnWidth,
        top: 0,
        width: columnWidth,
        height: "100%",
      }}
    >
      <Pressable
        style={{ flex: 1 }}
        onPress={() => onPress(ref)}
        accessibilityRole="button"
        accessibilityLabel={item.dateLabel}
        accessibilityState={{ selected: isSelected }}
      />
    </View>
  );
}

// ─── AnimatedSegment ────────────────────────────────────────────────────────
const AnimatedSegment = ({
  x,
  barWidth,
  color,
  targetHeight,
  targetCumulativeHeight,
  bottomY,
  isTop,
}: {
  x: number;
  barWidth: number;
  color: string;
  targetHeight: number;
  targetCumulativeHeight: number;
  bottomY: number;
  isTop: boolean;
}) => {
  const animatedProps = useAnimatedProps(() => ({
    height: withTiming(targetHeight, { duration: 400 }),
    y: withTiming(bottomY - targetCumulativeHeight - targetHeight, {
      duration: 400,
    }),
  }));
  return (
    <AnimatedRect
      x={x}
      width={barWidth}
      fill={color}
      rx={isTop ? 2 : 0}
      animatedProps={animatedProps}
    />
  );
};

const useStyles = makeStyles((C) => ({
  card: {
    backgroundColor: C.surfaceContainerLowest,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.outlineVariant,
    overflow: "hidden",
    marginBottom: 18,
  },
  chartRow: {
    flexDirection: "row",
  },
  skeletonRow: {
    height: CHART_HEIGHT,
    alignItems: "flex-end",
    justifyContent: "space-around",
    paddingHorizontal: 16,
    paddingBottom: PADDING_BOTTOM,
    paddingTop: PADDING_TOP,
  },
  skeletonColumn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  skeletonBar: {
    width: "56%",
    height: "60%",
    borderRadius: 4,
    backgroundColor: C.surfaceContainerHigh,
  },
  axisColumn: {
    width: AXIS_WIDTH,
    height: CHART_HEIGHT,
    position: "relative",
  },
  axisLabel: {
    position: "absolute",
    right: 4,
    fontSize: 10,
    fontWeight: "700",
    color: C.outline,
  },
  axisLabelHidden: {
    opacity: 0,
  },
  axisTargetLabel: {
    position: "absolute",
    right: 4,
    fontSize: 11,
    fontWeight: "800",
    color: C.tertiary,
  },
  axisTargetCaption: {
    position: "absolute",
    right: 4,
    fontSize: 8,
    fontWeight: "700",
    color: C.tertiary,
    opacity: 0.9,
  },
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  tooltipBox: {
    backgroundColor: C.surfaceContainerLowest,
    padding: 12,
    borderRadius: 12,
    shadowColor: C.shadow,
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  popoverHeader: {
    borderBottomWidth: 1,
    borderBottomColor: C.outlineVariant,
    marginBottom: 8,
    paddingBottom: 4,
  },
  popoverTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: C.onSurface,
  },
  popoverRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  popoverLabel: {
    fontSize: 11,
    color: C.outline,
    flex: 1,
  },
  popoverValue: {
    fontSize: 11,
    fontWeight: "700",
    color: C.onSurface,
  },
  popoverFooter: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: C.outlineVariant,
  },
  totalText: {
    fontSize: 11,
    fontWeight: "800",
    color: C.primary,
    textAlign: "right",
  },
}));
