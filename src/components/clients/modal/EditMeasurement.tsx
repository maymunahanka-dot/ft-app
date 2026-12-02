import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { Measurement, useMeasurementStore } from "@/src/stores/measurementSlice";
import { Client } from "@/src/types/client";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { Plus, Lightbulb, Save, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { HapticTab } from "../../haptic-tab";

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";

type Props = {
  client: Client;
  visible: boolean;
  onClose: () => void;
  /** When provided the modal is in edit mode for an existing measurement */
  editingMeasurement?: Measurement | null;
};

const AddMeasurements: React.FC<Props> = ({
  visible,
  onClose,
  client,
  editingMeasurement,
}) => {
  const { t: tx } = useTranslation();
  const addMeasurements = useMeasurementStore((s) => s.addMeasurements);
  const editMeasurement = useMeasurementStore((s) => s.editMeasurement);
  const loading = useMeasurementStore((s) => s.loading);
  const { isDark } = useTheme();

  const isEditMode = !!editingMeasurement;

  const modalBg = isDark ? "#1c1c1e" : "white";
  const sectionBg = isDark ? "rgba(255,255,255,0.05)" : "#F9FAFB";
  const sectionBorder = isDark ? "rgba(255,255,255,0.08)" : "#E5E7EB";
  const textColor = isDark ? Colors.text.white : Colors.text.black;
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "white";
  const inputColor = isDark ? Colors.text.white : "black";
  const placeholderColor = isDark ? "rgba(120,120,120,1)" : "grey";
  const infoBg = isDark ? "rgba(43,127,255,0.12)" : "#EFF6FF";
  const infoBorder = isDark ? "rgba(43,127,255,0.2)" : "#DBEAFE";

  // Several measurements can be added at once (edit mode keeps one)
  type Row = { field: string; value: string };
  const [rows, setRows] = useState<Row[]>([{ field: "", value: "" }]);
  const [unit, setUnit] = useState("inches");

  useEffect(() => {
    if (editingMeasurement) {
      setRows([{ field: editingMeasurement.name, value: editingMeasurement.value }]);
      setUnit(editingMeasurement.unit ?? "inches");
    } else {
      setRows([{ field: "", value: "" }]);
      setUnit("inches");
    }
  }, [editingMeasurement, visible]);

  const setRow = (i: number, key: keyof Row, v: string) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [key]: v } : r)));
  const addRow = () => setRows((prev) => [...prev, { field: "", value: "" }]);
  const removeRow = (i: number) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : [{ field: "", value: "" }]));

  const handleSave = async () => {
    const valid = rows
      .map((r) => ({ name: r.field.trim(), value: r.value.trim() }))
      .filter((r) => r.name && r.value);
    if (!valid.length) return;

    let success = false;
    if (isEditMode && editingMeasurement) {
      success = await editMeasurement(editingMeasurement.id, { ...valid[0], unit });
    } else {
      success = await addMeasurements(client.email, valid.map((r) => ({ ...r, unit })));
    }

    if (success) onClose();
  };

  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      transparent
      animationType="fade"
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.modalContainer, { backgroundColor: modalBg }]}>
          {/* Title row */}
          <View style={styles.row}>
            <Text style={[styles.reg14, { color: textColor }]}>
              {isEditMode ? tx("auto.editMeasurement_b489") : tx("auto.addMeasurement_7891")}
            </Text>
            <HapticTab hitSlop={20} onPress={onClose}>
              <X
                size={scale(18)}
                color={isDark ? "rgba(160,160,160,1)" : "black"}
              />
            </HapticTab>
          </View>

          <KeyboardAvoidingView
            style={{ backgroundColor: modalBg }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? spacing(50) : 0}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces={false}
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardDismissMode="interactive"
            >
              <View
                style={[
                  styles.section,
                  { backgroundColor: sectionBg, borderColor: sectionBorder },
                ]}
              >
                {rows.map((row, i) => (
                  <View key={i} style={{ gap: spacing(8) }}>
                    <View style={styles.row}>
                      <Text style={[styles.reg12, { color: isDark ? "rgba(160,160,160,1)" : Colors.text.gray }]}>
                        {tx("auto.measurementName_7bf8")}
                        {rows.length > 1 ? ` ${i + 1}` : ""}
                      </Text>
                      {!isEditMode && rows.length > 1 && (
                        <HapticTab hitSlop={10} onPress={() => removeRow(i)}>
                          <X size={scale(14)} color={isDark ? "rgba(160,160,160,1)" : Colors.grey} />
                        </HapticTab>
                      )}
                    </View>
                    <View style={{ flexDirection: "row", gap: spacing(8) }}>
                      <TextInput
                        value={row.field}
                        onChangeText={(t) => setRow(i, "field", t)}
                        placeholder={tx("auto.eGChest_d7b9")}
                        placeholderTextColor={placeholderColor}
                        style={[
                          Styles.input,
                          { flex: 1.3, fontFamily: "regular", paddingVertical: 0, backgroundColor: inputBg, color: inputColor },
                        ]}
                      />
                      <View style={[Styles.input2, { flex: 1, backgroundColor: inputBg }]}>
                        <TextInput
                          value={row.value}
                          onChangeText={(t) => setRow(i, "value", t)}
                          placeholder={tx("auto.eG36_d6ea")}
                          placeholderTextColor={placeholderColor}
                          style={[styles.input, { color: inputColor }]}
                          keyboardType="numeric"
                        />
                        <Text style={[styles.reg12, { color: isDark ? "rgba(160,160,160,1)" : Colors.grey }]}>{unit}</Text>
                      </View>
                    </View>
                  </View>
                ))}

                {!isEditMode && (
                  <HapticTab onPress={addRow} style={{ flexDirection: "row", alignItems: "center", gap: spacing(6), alignSelf: "flex-start", paddingVertical: spacing(4) }}>
                    <Plus size={scale(16)} color={Colors.primary} />
                    <Text style={[styles.reg12, { color: Colors.primary }]}>Add another</Text>
                  </HapticTab>
                )}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>

          {/* Tip — only show on add mode */}
          {!isEditMode && (
            <View
              style={[
                styles.infoBox,
                { backgroundColor: infoBg, borderColor: infoBorder },
              ]}
            >
              <Lightbulb size={scale(15)} color="#2B7FFF" />
              <View style={{ gap: spacing(4), flexShrink: 1 }}>
                <Text
                  style={[
                    styles.reg12,
                    {
                      color: isDark ? "#7BAEFF" : "#1C398E",
                      lineHeight: 16,
                    },
                  ]}
                >
                  {tx("auto.tip_d19c")}
                </Text>
                <Text
                  style={[
                    styles.reg10,
                    { color: isDark ? "#7BAEFF" : "#1447E6" },
                  ]}
                >
                  {tx("auto.commonChestWaistHipsShoulder_5264")}
                </Text>
              </View>
            </View>
          )}

          {/* Save button */}
          <HapticTab onPress={handleSave} style={styles.rowBtn}>
            {loading ? (
              <ActivityIndicator size={scale(18)} color="white" />
            ) : (
              <>
                <Save size={scale(18)} color="white" />
                <Text style={styles.reg16}>
                  {isEditMode ? tx("auto.update_fb91") : tx("auto.save_efc0")}
                </Text>
              </>
            )}
          </HapticTab>
        </View>
      </View>
    </Modal>
  );
};

export default AddMeasurements;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.black80,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: "90%",
    borderRadius: 16,
    paddingHorizontal: spacing(20),
    paddingVertical: spacing(16),
    gap: spacing(12),
    elevation: 5,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reg14: { fontFamily: "regular", fontSize: scaleFontSize(14) },
  reg16: { fontFamily: "regular", fontSize: scaleFontSize(16), color: "white" },
  reg12: { fontFamily: "regular", fontSize: scaleFontSize(12) },
  reg10: { fontFamily: "regular", fontSize: scaleFontSize(10) },
  section: {
    padding: spacing(17),
    borderWidth: 1,
    borderRadius: 16,
    gap: spacing(12),
  },
  rowBtn: {
    backgroundColor: Colors.primary,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing(10),
    height: 45,
    borderRadius: 16,
  },
  input: {
    height: 48,
    flex: 1,
    fontFamily: "regular",
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  infoBox: {
    marginVertical: spacing(4),
    padding: spacing(14),
    flexDirection: "row",
    gap: spacing(8),
    borderWidth: 1,
    borderRadius: 16,
  },
});
