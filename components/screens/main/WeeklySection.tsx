// components/screens/main/WeeklySection.tsx
import { WeeklyChart } from "@/components/screens/main/WeeklyChart";
import React, { memo } from "react";
import { View } from "react-native";

interface WeeklySectionProps {
  selectedDate: Date;
  onPrevDay: () => void;
  onNextDay: () => void;
  onSelectDay: (date: Date) => void;
}

function WeeklySection(props: WeeklySectionProps) {
  return (
    <View>
      <WeeklyChart {...props} />
    </View>
  );
}

export default memo(WeeklySection);
