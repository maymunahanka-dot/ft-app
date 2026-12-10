import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { tl } from "@/src/i18n";
import { scaleFontSize, spacing } from "@/src/utils/random";
import { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";

/** Colours shared by the scan and label screens */
export function useCodeColors() {
  const { isDark } = useTheme();
  return {
    isDark,
    bg: isDark ? "#0f0f0f" : "#ffffff",
    sheet: isDark ? "#1a1a1a" : "#ffffff",
    card: isDark ? "rgba(255,255,255,0.05)" : "#F9FAFB",
    border: isDark ? "rgba(255,255,255,0.12)" : "#E5E7EB",
    text: isDark ? Colors.text.white : Colors.text.black,
    sub: isDark ? "rgba(160,160,160,1)" : "rgba(106, 114, 130, 1)",
    input: isDark ? "rgba(255,255,255,0.06)" : "#ffffff",
    tint: isDark ? "rgba(22,152,141,0.18)" : "#E8F5F4",
  };
}

type BtnProps = {
  title: string;
  onPress: () => void;
  icon?: LucideIcon;
  kind?: "primary" | "outline" | "danger";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Btn({ title, onPress, icon: Icon, kind = "outline", loading, disabled, style }: BtnProps) {
  const c = useCodeColors();
  const color = kind === "outline" ? c.text : "white";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        kind === "primary" && { backgroundColor: Colors.primary, borderColor: Colors.primary },
        kind === "danger" && { backgroundColor: "#DC2626", borderColor: "#DC2626" },
        kind === "outline" && { borderColor: c.border, backgroundColor: c.input },
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={color} /> : Icon ? <Icon size={16} color={color} /> : null}
      <Text numberOfLines={1} style={[styles.btnText, { color }]}>{tl(title)}</Text>
    </Pressable>
  );
}

type ChoicesProps<T extends string> = {
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
};

/** Row of choices where one is picked */
export function Choices<T extends string>({ value, options, onChange }: ChoicesProps<T>) {
  const c = useCodeColors();
  return (
    <View style={styles.choices}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            disabled={o.disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[
              styles.choice,
              { borderColor: on ? Colors.primary : c.border, backgroundColor: on ? c.tint : c.input, opacity: o.disabled ? 0.4 : 1 },
            ]}
          >
            <Text style={[styles.choiceText, { color: on ? Colors.primary : c.text }]}>{tl(o.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing(6),
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing(14),
  },
  btnText: { fontFamily: "medium", fontSize: scaleFontSize(14), flexShrink: 1 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing(8) },
  choice: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing(12), paddingVertical: spacing(8) },
  choiceText: { fontFamily: "medium", fontSize: scaleFontSize(13) },
});
