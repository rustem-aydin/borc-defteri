import { C, DARK } from "@/constants/colors";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "react-native";

const appPalette = { light: C, dark: DARK } as const;

/**
 * Keys that only exist in the app palette, with the token they stand for.
 * `Colors` (Expo template palette) supplies `text`, `background`, `icon`, ...
 */
const appColorAliases = {
  primary: "primary",
  primaryForeground: "onPrimary",
  mutedForeground: "onSurfaceVariant",
  textMuted: "onSurfaceVariant",
  card: "surfaceContainer",
} as const satisfies Record<string, keyof typeof C>;

type TemplateColorName = keyof typeof Colors.light & keyof typeof Colors.dark;
type AppColorName = keyof typeof appColorAliases;

export function useColor(
  colorName: TemplateColorName | AppColorName,
  props?: { light?: string; dark?: string },
) {
  const theme = useColorScheme() ?? "light";
  const colorFromProps = props?.[theme];

  if (colorFromProps) {
    return colorFromProps;
  }

  if (colorName in appColorAliases) {
    return appPalette[theme][appColorAliases[colorName as AppColorName]];
  }

  return Colors[theme][colorName as TemplateColorName];
}
