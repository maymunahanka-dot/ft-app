/**
 * Design form inputs that match the web (AddDesignPanel): the client's name and phone
 * (typed, or filled in by picking a client), the category, and a custom category for "Others".
 * Used by the create and edit design screens.
 */
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { tl } from "@/src/i18n";
import { scale, spacing } from "@/src/utils/random";
import { ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, TextInput, View } from "react-native";

export const DESIGN_CATEGORIES = ["Uniforms", "Shirts", "Children's Wear", "Dresses", "Tops", "Bottoms", "Others"];

export type DesignWebValues = {
  clientName: string;
  clientPhone: string;
  category: string;
  customCategory: string;
};

type Props = {
  values: DesignWebValues;
  onChange: (field: keyof DesignWebValues, value: string) => void;
  errors?: { category?: string; customCategory?: string };
  /** "client" = the client name and phone inputs, "category" = the category inputs */
  part: "client" | "category";
};

const DesignWebFields = ({ values, onChange, errors = {}, part }: Props) => {
  const { t: tx } = useTranslation();
  const { isDark } = useTheme();
  const [categoryModal, setCategoryModal] = useState(false);

  const labelColor = isDark ? "rgba(160,160,160,1)" : "#4A5565";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "white";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;
  const inputTextColor = isDark ? Colors.text.white : Colors.black;
  const placeholderColor = isDark ? "rgba(100,100,100,1)" : Colors.grayText;
  const activeColor = isDark ? Colors.text.white : "rgba(10, 10, 10, 1)";
  const chevronColor = isDark ? "rgba(160,160,160,1)" : Colors.grey;
  const inputStyle = [
    Styles.input,
    { paddingVertical: 0, paddingHorizontal: spacing(16), backgroundColor: inputBg, borderColor: inputBorder, color: inputTextColor },
  ];
  const errorStyle = { ...Styles.reg12, color: "red", marginTop: 4 };
  const red = { color: "rgba(251, 44, 54, 1)" };

  if (part === "client") {
    return (
      <>
        <View style={Styles.inputContainer}>
          <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.clientName_130c")}</Text>
          <TextInput
            value={values.clientName}
            onChangeText={(t) => onChange("clientName", t)}
            placeholder={tx("auto.enterClientName_9691")}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
        </View>
        <View style={Styles.inputContainer}>
          <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.clientPhone_93d9")}</Text>
          <TextInput
            value={values.clientPhone}
            onChangeText={(t) => onChange("clientPhone", t)}
            placeholder={tx("auto.eG08034567890_5ce3")}
            placeholderTextColor={placeholderColor}
            keyboardType="phone-pad"
            style={inputStyle}
          />
        </View>
      </>
    );
  }

  return (
    <>
      <View style={Styles.inputContainer}>
        <Text style={[Styles.label, { color: labelColor }]}>
          {tx("auto.category_a3c6")}<Text style={red}> *</Text>
        </Text>
        <Pressable
          style={[Styles.input, { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]}
          onPress={() => setCategoryModal(true)}
        >
          <Text style={[Styles.reg16, { color: activeColor }]}>{tl(values.category)}</Text>
          <ChevronDown size={scale(20)} color={chevronColor} />
        </Pressable>
        {errors.category ? <Text style={errorStyle}>{errors.category}</Text> : null}
      </View>

      {values.category === "Others" && (
        <View style={Styles.inputContainer}>
          <Text style={[Styles.label, { color: labelColor }]}>
            {tx("auto.customCategory_3b14")}<Text style={red}> *</Text>
          </Text>
          <TextInput
            value={values.customCategory}
            onChangeText={(t) => onChange("customCategory", t)}
            placeholder={tx("auto.enterCustomCategory_f47a")}
            placeholderTextColor={placeholderColor}
            style={inputStyle}
          />
          {errors.customCategory ? <Text style={errorStyle}>{errors.customCategory}</Text> : null}
        </View>
      )}

      {categoryModal && (
        <SelectFilterModal
          data={DESIGN_CATEGORIES.map((c) => ({ label: c, value: c }))}
          visible={categoryModal}
          handleOption={(option) => onChange("category", option)}
          selected={values.category}
          onClose={() => setCategoryModal(false)}
        />
      )}
    </>
  );
};

export default DesignWebFields;
