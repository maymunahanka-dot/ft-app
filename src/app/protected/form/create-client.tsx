import PrimaryButton from "@/src/components/button/PrimaryButton";
import { HapticTab } from "@/src/components/haptic-tab";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { getCurrentUserEmail } from "@/src/lib/auth-utils";
import { useClientStore } from "@/src/stores/clientSlice";
import { Client } from "@/src/types/client";
import { FormatDateToYYYYMMDD, scale, scaleFontSize, spacing } from "@/src/utils/random";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";

const CreateClientScreen = () => {
  const { t: tx } = useTranslation();
  // Opened with a clientId (the Edit button on a client's page) = edit that client
  const { clientId } = useLocalSearchParams<{ clientId?: string }>();
  const isEdit = !!clientId;
  const saveClient = useClientStore((state) => state.saveClient);
  const editClient = useClientStore((state) => state.editClient);
  const getClientById = useClientStore((state) => state.getClientById);
  const loading = useClientStore((state) => state.loading);

  const { isDark } = useTheme();
  const { top } = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : Colors.text.black;
  const labelColor = isDark ? "rgba(160,160,160,1)" : Colors.label;
  const inputBg = isDark ? "rgba(255,255,255,0.05)" : "white";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;
  const inputTextColor = isDark ? Colors.text.white : Colors.black;
  const placeholderColor = isDark ? "rgba(100,100,100,1)" : Colors.grayText;
  const dividerColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(229,231,235,1)";

  const [clientData, setClientData] = useState<Client>({
    id: "",
    name: "",
    phone: "",
    email: "",
    lastVisit: "",
    tailorId: getCurrentUserEmail(),
    userEmail: getCurrentUserEmail(),
    createdAt: "",
    notes: "",
    address: "",
    status: "Active",
  });

  const [error, setError] = useState({ name: "", phone: "", email: "" });

  // Fill the form with the client being edited
  useEffect(() => {
    if (!clientId) return;
    getClientById(String(clientId)).then((c) => {
      if (!c) return;
      setClientData((prev) => ({
        ...prev,
        id: c.id,
        name: c.name ?? "",
        email: c.email ?? "",
        phone: c.phone ?? "",
        address: c.address ?? "",
        status: c.status || "Active",
        notes: c.notes ?? "",
      }));
    });
  }, [clientId, getClientById]);

  const handleDataChange = (field: keyof typeof clientData, value: string) => {
    setClientData({ ...clientData, [field]: value });
    if (error[field as keyof typeof error]) {
      setError((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors = { name: "", email: "", phone: "" };
    let isValid = true;

    if (!clientData.name.trim()) {
      newErrors.name = tx("auto.clientNameIsRequired_2cf1");
      isValid = false;
    }
    if (!clientData.email.trim()) {
      newErrors.email = tx("auto.emailAddressIsRequired_e7f0");
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientData.email)) {
      newErrors.email = tx("auto.enterAValidEmailAddress_1577");
      isValid = false;
    }
    if (!clientData.phone.trim()) {
      newErrors.phone = tx("auto.phoneNumberIsRequired_f845");
      isValid = false;
    } else if (clientData.phone.trim().length < 6) {
      newErrors.phone = tx("auto.pleaseEnterAValidPhone_4986");
      isValid = false;
    }

    setError(newErrors);
    return isValid;
  };

  const handleSaveClient = async () => {
    if (!validateForm()) return;
    if (isEdit) {
      try {
        // Only the fields on this form, like the web edit
        await editClient(
          {
            id: clientData.id || String(clientId),
            name: clientData.name.trim(),
            email: clientData.email.trim(),
            phone: clientData.phone.replace(/[\s()-]/g, ""),
            address: (clientData.address || "").trim(),
            status: clientData.status || "Active",
            notes: (clientData.notes || "").trim(),
          } as Client,
          clientData.phone,
        );
        router.replace({ pathname: "/protected/client/[id]", params: { id: clientData.id || String(clientId) } });
      } catch (e) {
        console.error("Error updating client", e);
      }
      return;
    }
    try {
      await saveClient({
        ...clientData,
        // backend generates its own id; we pass phone as a candidate
        // so existing data keyed by phone stays consistent
        id: clientData.phone,
        createdAt: new Date().toISOString(),
        lastVisit: FormatDateToYYYYMMDD(new Date().toISOString()),
      });
      handleBack();
    } catch (e) {
      console.error("Error saving client", e);
    }
  };

  const handleBack = () =>
    isEdit
      ? router.replace({ pathname: "/protected/client/[id]", params: { id: String(clientId) } })
      : router.replace("/(tabs)/Clients");

  const inputStyle = [
    Styles.input,
    {
      paddingVertical: 0,
      paddingHorizontal: spacing(16),
      backgroundColor: inputBg,
      borderColor: inputBorder,
      color: inputTextColor,
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: top }]}>
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Header */}
      <View style={styles.header}>
        <HapticTab style={styles.backBtn} onPress={handleBack}>
          <ChevronLeft
            size={scale(20)}
            color={isDark ? "rgba(200,200,200,1)" : "rgba(54,65,83,1)"}
            strokeWidth={1.5}
          />
        </HapticTab>
        <Text style={[styles.title, { color: textColor }]}>{isEdit ? tx("auto.editClient_f618") : tx("auto.addNewClient_69d9")}</Text>
      </View>

      <View style={[styles.divider, { backgroundColor: dividerColor }]} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? spacing(50) : spacing(0)}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.scrollContent}
          keyboardDismissMode="interactive"
        >
          {/* Name */}
          <View style={Styles.inputContainer}>
            <Text style={[Styles.label, { color: labelColor }]}>
              {tx("auto.name_709a")}{" "}<Text style={styles.red}>*</Text>
            </Text>
            <TextInput
              value={clientData.name}
              onChangeText={(t) => handleDataChange("name", t)}
              placeholder={tx("auto.enterClientSFullName_29f9")}
              placeholderTextColor={placeholderColor}
              returnKeyType="next"
              keyboardType="default"
              autoCorrect={false}
              style={inputStyle}
            />
            {error.name ? <Text style={styles.errorText}>{error.name}</Text> : null}
          </View>

          {/* Email */}
          <View style={Styles.inputContainer}>
            <Text style={[Styles.label, { color: labelColor }]}>
              {tx("auto.emailAddress_09ba")}{" "}<Text style={styles.red}>*</Text>
            </Text>
            <TextInput
              value={clientData.email}
              onChangeText={(t) => handleDataChange("email", t)}
              placeholder="client@email.com"
              placeholderTextColor={placeholderColor}
              returnKeyType="next"
              keyboardType="email-address"
              autoCorrect={false}
              autoCapitalize="none"
              style={inputStyle}
            />
            {error.email ? <Text style={styles.errorText}>{error.email}</Text> : null}
          </View>

          {/* Phone */}
          <View style={Styles.inputContainer}>
            <Text style={[Styles.label, { color: labelColor }]}>
              {tx("auto.phoneNumber_ab25")}{" "}<Text style={styles.red}>*</Text>
            </Text>
            <TextInput
              value={clientData.phone}
              onChangeText={(t) => handleDataChange("phone", t)}
              placeholder="08012345678"
              placeholderTextColor={placeholderColor}
              returnKeyType="done"
              keyboardType="number-pad"
              maxLength={16}
              style={inputStyle}
            />
            {error.phone ? <Text style={styles.errorText}>{error.phone}</Text> : null}
          </View>

          {/* Address (optional, like the web) */}
          <View style={Styles.inputContainer}>
            <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.address_d70f")}</Text>
            <TextInput
              value={clientData.address}
              onChangeText={(t) => handleDataChange("address", t)}
              placeholder={tx("auto.enterClientSAddressOptional_5ed9")}
              placeholderTextColor={placeholderColor}
              returnKeyType="next"
              style={inputStyle}
            />
          </View>

          {/* Status: Active / Inactive */}
          <View style={Styles.inputContainer}>
            <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.status_bae7")}</Text>
            <View style={styles.statusRow}>
              {(["Active", "Inactive"] as const).map((s) => {
                const on = clientData.status === s;
                return (
                  <HapticTab
                    key={s}
                    onPress={() => handleDataChange("status", s)}
                    style={[
                      styles.statusBtn,
                      { borderColor: on ? Colors.primary : inputBorder, backgroundColor: on ? Colors.primary20 : inputBg },
                    ]}
                  >
                    <View style={[styles.statusDot, { backgroundColor: s === "Active" ? "#16a34a" : "#9ca3af" }]} />
                    <Text style={{ color: inputTextColor, fontFamily: on ? "medium" : "regular", fontSize: scaleFontSize(14) }}>
                      {s === "Active" ? tx("auto.active_a733") : tx("auto.inactive_09af")}
                    </Text>
                  </HapticTab>
                );
              })}
            </View>
          </View>

          {/* Notes */}
          <View style={Styles.inputContainer}>
            <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.notes_7044")}</Text>
            <TextInput
              value={clientData.notes}
              onChangeText={(t) => handleDataChange("notes", t)}
              placeholder={tx("auto.addNotesAboutThisClient_e321")}
              placeholderTextColor={placeholderColor}
              multiline
              textAlignVertical="top"
              style={[
                Styles.input,
                {
                  height: 100,
                  paddingTop: spacing(14),
                  paddingHorizontal: spacing(16),
                  backgroundColor: inputBg,
                  borderColor: inputBorder,
                  color: inputTextColor,
                },
              ]}
            />
          </View>

          <View style={styles.btnWrapper}>
            <PrimaryButton title={isEdit ? tx("auto.saveChanges_fa29") : tx("auto.saveClient_1958")} onPress={handleSaveClient} loading={loading} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

export default CreateClientScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(8),
    paddingHorizontal: spacing(16),
    paddingTop: spacing(12),
    paddingBottom: spacing(14),
  },
  backBtn: {
    width: 32,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontFamily: "medium",
    fontSize: scaleFontSize(20),
    lineHeight: 28,
  },
  divider: {
    height: 1,
    marginHorizontal: spacing(16),
    marginBottom: spacing(4),
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing(16),
    paddingTop: spacing(20),
    paddingBottom: spacing(40),
    gap: spacing(16),
  },
  red: {
    color: "rgba(251,44,54,1)",
  },
  errorText: {
    fontFamily: "regular",
    fontSize: scaleFontSize(12),
    color: "rgba(251,44,54,1)",
    marginTop: spacing(3),
  },
  btnWrapper: {
    marginTop: spacing(8),
  },
  statusRow: {
    flexDirection: "row",
    gap: spacing(10),
  },
  statusBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing(8),
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
