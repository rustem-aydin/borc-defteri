import { C, DARK, type ColorScheme } from "@/constants/colors";
import { useColorScheme } from "react-native";

export function useColor(
  colorName: keyof ColorScheme,
  props?: { light?: string; dark?: string },
) {
  const theme = useColorScheme() ?? "light";
  const colorFromProps = props?.[theme];

  if (colorFromProps) {
    return colorFromProps;
  } else {
    return (theme === "dark" ? DARK : C)[colorName];
  }
}
