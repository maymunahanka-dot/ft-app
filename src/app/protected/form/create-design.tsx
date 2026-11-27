import PrimaryButton from "@/src/components/button/PrimaryButton";
import SelectClientModal from "@/src/components/form/order/SelectClientModal";
import { HapticTab } from "@/src/components/haptic-tab";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { useUserImage } from "@/src/hooks/useUserImage";
import { getCurrentUserEmail } from "@/src/lib/auth-utils";
import { useDisplayCurrency } from "@/src/hooks/useDisplayCurrency";
import { useClientStore } from "@/src/stores/clientSlice";
import { useDesignStore } from "@/src/stores/designSlice";
import { Client } from "@/src/types/client";
import { validateDesignForm } from "@/src/utils/formValidation";
import { formatPrice, scale, scaleFontSize, spacing } from "@/src/utils/random";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronDown, ChevronLeft, Upload } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";
import DesignWebFields, { DesignWebValues } from "@/src/components/design/DesignWebFields";

const CreateDesignScreen = () => {
  const { t: tx } = useTranslation();
  const { clientId } = useLocalSearchParams<{ clientId?: string }>();
  const createDesign = useDesignStore((state) => state.createDesign);
  const { symbol, toNaira, blockUntilRate } = useDisplayCurrency();
  const loading = useDesignStore((state) => state.loading);

  const { isDark } = useTheme();
  const { top } = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : "rgba(54, 65, 83, 1)";
  const labelColor = isDark ? "rgba(160,160,160,1)" : "#4A5565";
  const subLabelColor = isDark ? "rgba(120,120,120,1)" : "#99A1AF";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "white";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;
  const inputTextColor = isDark ? Colors.text.white : Colors.black;
  const placeholderColor = isDark ? "rgba(100,100,100,1)" : Colors.grayText;
  const dropdownTextColor = isDark ? "rgba(200,200,200,1)" : "rgba(10, 10, 10, 0.5)";
  const chevronColor = isDark ? "rgba(160,160,160,1)" : Colors.grey;
  const imagePickerBorder = isDark ? "rgba(255,255,255,0.1)" : "#D1D5DC";
  const iconCircleBg = isDark ? "rgba(255,255,255,0.08)" : "#F3F4F6";
  const iconColor = isDark ? "rgba(160,160,160,1)" : "#99A1AF";

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientModal, setClientModal] = useState(false);
  const toggleClientModal = () => setClientModal((prev) => !prev);

  const { image, pickImage } = useUserImage({
    returnBase64: false,
    maxWidth: 1024,
    compress: 0.8,
  });

  useEffect(() => {
    if (image) {
      setDesignDetails((prev) => ({
        ...prev,
        imageUrl: image, // local file URI — store uploads it to Cloudinary
      }));
    }
  }, [image]);

  const handlePickImage = async () => {
    try {
      await pickImage();
    } catch (error) {
      console.error("error handling image", error);
    }
  };

  const [designDetails, setDesignDetails] = useState({
    imageUrl: "",
    clientId: clientId ? clientId : "",
    name: "",
    price: "",
    description: "",
    notes: "",
  });

  // Client name/phone and category, like the web
  const [webValues, setWebValues] = useState<DesignWebValues>({
    clientName: "",
    clientPhone: "",
    category: "Uniforms",
    customCategory: "",
  });
  const [categoryError, setCategoryError] = useState({ category: "", customCategory: "" });
  const handleWebChange = (field: keyof DesignWebValues, value: string) => {
    setWebValues((prev) => ({ ...prev, [field]: value }));
    if (field === "customCategory" || field === "category") setCategoryError({ category: "", customCategory: "" });
  };

  const [error, setError] = useState({
    imageUrl: "",
    name: "",
    price: "",
    description: "",
    notes: "",
  });

  const handleDetailsChange = (field: keyof typeof designDetails, value: string) => {
    setDesignDetails((prev) => ({ ...prev, [field]: value }));
    if (error[field as keyof typeof error]) {
      setError((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const client = clientId ? clientId : selectedClient ? selectedClient.id : null;

  // Opened from a client's page: fill in that client's name and phone
  const clients = useClientStore((state) => state.clients);
  useEffect(() => {
    if (!clientId) return;
    const c = clients.find((x) => x.id === clientId);
    if (c) setWebValues((prev) => ({ ...prev, clientName: prev.clientName || c.name || "", clientPhone: prev.clientPhone || c.phone || "" }));
  }, [clientId, clients]);

  const handleCreateDesign = async () => {
    const { isValid, errors } = validateDesignForm(designDetails);
    setError(errors);
    const catErrors = {
      category: webValues.category ? "" : tx("auto.categoryIsRequired_eb1a"),
      customCategory:
        webValues.category === "Others" && !webValues.customCategory.trim() ? tx("auto.customCategoryIsRequired_403f") : "",
    };
    setCategoryError(catErrors);
    // The client is optional, like on the web
    if (!isValid || catErrors.category || catErrors.customCategory || blockUntilRate()) return;
    try {
      const priceNum = toNaira(parseFloat(designDetails.price.replace(/[^0-9.]/g, "")) || 0) ?? 0;
      await createDesign({
        userEmail: getCurrentUserEmail(),
        name: designDetails.name.trim(),
        price: priceNum,
        description: designDetails.description?.trim() || "",
        imageUrl: designDetails.imageUrl,
        clientId: client || "",
        category: webValues.category as any,
        customCategory: webValues.category === "Others" ? webValues.customCategory.trim() : "",
        clientName: webValues.clientName.trim(),
        clientPhone: webValues.clientPhone.trim(),
        status: "Active",
      } as any);
      handleBack();
    } catch (err) {
      console.error("Error creating design", err);
    }
  };

  const handleBack = () => router.replace("/(tabs)/Designs");

  const inputStyle = [
    Styles.input,
    { paddingVertical: 0, paddingHorizontal: spacing(16), backgroundColor: inputBg, borderColor: inputBorder, color: inputTextColor },
  ];

  return (
    <>
      <View style={{ flex: 1, paddingTop: top, backgroundColor: bg }}>
        <StatusBar style={isDark ? "light" : "dark"} />

        <View style={styles.header}>
          <HapticTab
            style={styles.backBtn}
            onPress={handleBack}
          >
            <ChevronLeft size={scale(20)} color={isDark ? "rgba(200,200,200,1)" : "rgba(54, 65, 83, 1)"} strokeWidth={1.5} />
          </HapticTab>
          <Text style={[styles.reg24, { color: textColor }]}>{tx("auto.addNewDesign_a51d")}</Text>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: bg }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? spacing(50) : spacing(0)}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={{ flexGrow: 1, paddingVertical: spacing(30) }}
            keyboardDismissMode="interactive"
          >
            <View style={styles.content}>
              {!clientId && (
                <View style={Styles.inputContainer}>
                  <Text style={[Styles.label, { color: labelColor }]}>
                    {tx("auto.clientOptional_4042")}
                  </Text>
                  <Pressable
                    style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]}
                    onPress={toggleClientModal}
                  >
                    <Text style={[Styles.reg16, { color: dropdownTextColor }]}>
                      {selectedClient ? selectedClient.name : tx("auto.selectAClient_b222")}
                    </Text>
                    <ChevronDown size={scale(20)} color={chevronColor} />
                  </Pressable>
                </View>
              )}

              <DesignWebFields part="client" values={webValues} onChange={handleWebChange} />

              {/* image picker */}
              <View style={[Styles.inputContainer, { gap: spacing(12) }]}>
                <Text style={[styles.reg14, { color: labelColor }]}>
                  {tx("auto.styleImage_bae5")}
                </Text>
                <HapticTab
                  style={[styles.imagePicker, { borderColor: imagePickerBorder }]}
                  onPress={handlePickImage}
                >
                  {image ? (
                    <Image
                      source={{ uri: image }}
                      style={{ width: "100%", height: styles.imagePicker.height, borderRadius: styles.imagePicker.borderRadius }}
                    />
                  ) : (
                    <>
                      <View style={[styles.iconWrapper, { backgroundColor: iconCircleBg }]}>
                        <Upload size={scale(25)} color={iconColor} />
                      </View>
                      <View style={[styles.col, { justifyContent: "center", alignItems: "center" }]}>
                        <Text style={[styles.reg14, { color: labelColor }]}>{tx("auto.clickToUploadDesignImage_083c")}</Text>
                        <Text style={[styles.reg12, { color: subLabelColor }]}>{tx("auto.pngJpgUpTo10mb_951d")}</Text>
                      </View>
                    </>
                  )}
                </HapticTab>
                {error.imageUrl ? (
                  <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.imageUrl}</Text>
                ) : null}
              </View>

              {/* name */}
              <View style={Styles.inputContainer}>
                <Text style={[styles.reg14, { color: labelColor }]}>
                  {tx("auto.designName_32f6")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={designDetails.name}
                  onChangeText={(text) => handleDetailsChange("name", text)}
                  placeholder={tx("auto.eGAnkaraMaxiDress_dc17")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  keyboardType="default"
                  style={inputStyle}
                />
                {error.name ? (
                  <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.name}</Text>
                ) : null}
              </View>

              <DesignWebFields part="category" values={webValues} onChange={handleWebChange} errors={categoryError} />

              {/* price */}
              <View style={Styles.inputContainer}>
                <Text style={[styles.reg14, { color: labelColor }]}>
                  {tx("auto.price_40f8")}{symbol})
                </Text>
                <TextInput
                  value={formatPrice(designDetails.price)}
                  onChangeText={(text) => handleDetailsChange("price", text)}
                  placeholder={tx("auto.eG85000_f1bb")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  keyboardType="numeric"
                  autoCorrect={false}
                  style={inputStyle}
                />
                {error.price ? (
                  <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.price}</Text>
                ) : null}
              </View>

              {/* description */}
              <View style={Styles.inputContainer}>
                <Text style={[styles.reg14, { color: labelColor }]}>{tx("auto.description_55f8")}</Text>
                <TextInput
                  value={designDetails.description}
                  onChangeText={(text) => handleDetailsChange("description", text)}
                  placeholder={tx("auto.briefDescriptionOfTheDesign_7ce0")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  keyboardType="default"
                  style={[Styles.input, { height: 80, textAlignVertical: "top", paddingTop: spacing(15), paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
              </View>

              <View style={[styles.button, { marginTop: spacing(30) }]}>
                <PrimaryButton title={tx("auto.createDesign_d641")} onPress={handleCreateDesign} loading={loading} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {clientModal && (
        <SelectClientModal
          visible={clientModal}
          handleOption={(client) => {
            setSelectedClient(client);
            handleDetailsChange("clientId", client.id);
            // Picking a client fills the name and phone, like the web (they stay editable)
            setWebValues((prev) => ({ ...prev, clientName: client.name || "", clientPhone: client.phone || "" }));
          }}
          onClose={() => setClientModal(false)}
        />
      )}
    </>
  );
};

export default CreateDesignScreen;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: spacing(8),
    paddingHorizontal: spacing(16),
    paddingTop: spacing(12),
    paddingBottom: spacing(8),
  },
  backBtn: {
    width: 32,
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  col: { gap: spacing(4) },
  reg12: {
    fontFamily: "regular",
    fontSize: scaleFontSize(12),
  },
  reg14: {
    fontFamily: "regular",
    fontSize: scaleFontSize(14),
  },
  reg24: {
    fontFamily: "regular",
    fontSize: scaleFontSize(24),
    lineHeight: 32,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    gap: spacing(24),
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  red: { color: "rgba(251, 44, 54, 1)" },
  imagePicker: {
    height: 150,
    gap: spacing(12),
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
  },
  iconWrapper: {
    width: 63,
    justifyContent: "center",
    alignItems: "center",
    aspectRatio: 1,
    borderRadius: 100,
  },
  button: {
    flex: 1,
    justifyContent: "flex-end",
  },
});
