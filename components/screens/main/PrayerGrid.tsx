import { getPrayerMetadata, PrayerKey } from "@/lib/prayers";
import { usePrayersQuery, usePushUpdate } from "@/hooks/usePrayersQuery";
import { StyleSheet, View } from "react-native";
import { useMadhab } from "@/hooks/useMadhab";
import { PrayerCard } from "./PrayerCard";

export function PrayerGrid({ selectedDate }: { selectedDate: Date }) {
  const { madhab } = useMadhab();
  const { data } = usePrayersQuery();
  const pushUpdate = usePushUpdate();
  const prayers = data?.prayers ?? [];

  // Vitir yalnızca Hanefi'de borçtur; mezhep seçimi belirler.
  const showVitir = madhab === "hanefi";
  const visiblePrayers = showVitir
    ? prayers
    : prayers.filter((prayer) => prayer.vakit_id !== "vitir");

  return (
    <View style={styles.grid}>
      {visiblePrayers.map((prayer) => {
        const meta = getPrayerMetadata(prayer.vakit_id as PrayerKey);
        return (
          <PrayerCard
            key={prayer.vakit_id}
            vakit_id={prayer.vakit_id}
            kalan_sayi={prayer.kalan_sayi}
            title={meta.label}
            color={meta.color}
            image={meta.image}
            onDecrement={() => {
              void pushUpdate(prayer.vakit_id, -1, selectedDate);
            }}
            onIncrement={() => {
              void pushUpdate(prayer.vakit_id, +1, selectedDate);
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
});
