import { tl } from "@/src/i18n";
import { scaleFontSize } from "@/src/utils/random";
import { Minus, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useCodeColors } from "./ui";

type Props = { value: number; min?: number; max: number; onChange: (n: number) => void };

/** − 1 + : a whole number kept between min and max; the number can also be typed */
export default function Stepper({ value, min = 1, max, onChange }: Props) {
  const c = useCodeColors();
  const [draft, setDraft] = useState<string | null>(null); // what is being typed
  const clamp = (n: number) => Math.min(Math.max(Math.round(n) || min, min), Math.max(min, max));

  const button = (Icon: typeof Plus, label: string, next: number, off: boolean) => (
    <Pressable
      disabled={off}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={tl(label)}
      onPress={() => {
        setDraft(null);
        onChange(clamp(next));
      }}
      style={[styles.btn, { borderColor: c.border, backgroundColor: c.input, opacity: off ? 0.35 : 1 }]}
    >
      <Icon size={16} color={c.text} />
    </Pressable>
  );

  return (
    <View style={styles.row}>
      {button(Minus, "Less", value - 1, value <= min)}
      <TextInput
        value={draft ?? String(value)}
        onChangeText={(t) => {
          const digits = t.replace(/[^0-9]/g, "");
          setDraft(digits);
          if (digits) onChange(clamp(Number(digits)));
        }}
        onBlur={() => setDraft(null)}
        keyboardType="number-pad"
        selectTextOnFocus
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.input }]}
      />
      {button(Plus, "More", value + 1, value >= max)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  btn: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  input: {
    width: 54,
    height: 38,
    borderWidth: 1,
    borderRadius: 10,
    textAlign: "center",
    paddingVertical: 0,
    paddingHorizontal: 4,
    fontFamily: "medium",
    fontSize: scaleFontSize(14),
    includeFontPadding: false,
  },
});
