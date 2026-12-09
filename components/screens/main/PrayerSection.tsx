// components/screens/main/PrayerSection.tsx
import { PrayerGrid } from "@/components/screens/main/PrayerGrid";
import React, { memo } from "react";
import { View } from "react-native";

interface PrayerSectionProps {
  selectedDate: Date;
}

function PrayerSection({ selectedDate }: PrayerSectionProps) {
  return (
    <View>
      <PrayerGrid selectedDate={selectedDate} />
    </View>
  );
}

export default memo(PrayerSection);
