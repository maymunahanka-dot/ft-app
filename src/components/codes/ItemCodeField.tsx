import { Styles } from "@/src/constants/styles";
import { tl } from "@/src/i18n";
import { newItemCode } from "@/src/lib/itemCodes";
import { scaleFontSize, spacing } from "@/src/utils/random";
import { Camera, Sparkles, Trash2, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CodeScanner from "./CodeScanner";
import ItemCodeImage from "./ItemCodeImage";
import { Btn, useCodeColors } from "./ui";

/** "Barcode / QR code" box on the add and edit item forms */
export default function ItemCodeField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  useTranslation();
  const c = useCodeColors();
  const { top } = useSafeAreaInsets();
  const [scanning, setScanning] = useState(false);
  const code = value.trim();

  return (
    <View style={{ gap: spacing(8) }}>
      <Text style={[Styles.label, { color: c.sub }]}>{tl("Barcode / QR code (Optional)")}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={tl("Scan, type or make a code")}
        placeholderTextColor={c.sub}
        autoCapitalize="characters"
        autoCorrect={false}
        style={[Styles.input, { paddingVertical: 0, backgroundColor: c.input, borderColor: c.border, color: c.text }]}
      />
      <View style={styles.row}>
        <Btn style={styles.flex} title="Scan" icon={Camera} onPress={() => setScanning(true)} />
        {code ? (
          <Btn style={styles.flex} title="Remove" icon={Trash2} onPress={() => onChange("")} />
        ) : (
          <Btn style={styles.flex} title="Make a code" icon={Sparkles} onPress={() => onChange(newItemCode())} />
        )}
      </View>
      {code ? <ItemCodeImage code={code} /> : null}

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ backgroundColor: c.bg }}
          contentContainerStyle={{ padding: 16, paddingTop: top + 12, gap: 16 }}
        >
          <View style={styles.head}>
            <Text style={[styles.title, { color: c.text }]}>{tl("Scan the code")}</Text>
            <Pressable onPress={() => setScanning(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel={tl("Close")}>
              <X size={24} color={c.text} />
            </Pressable>
          </View>
          <CodeScanner
            active={scanning}
            onCode={(scanned) => {
              onChange(scanned);
              setScanning(false);
            }}
          />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing(8) },
  flex: { flex: 1 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontFamily: "semibold", fontSize: scaleFontSize(20) },
});
