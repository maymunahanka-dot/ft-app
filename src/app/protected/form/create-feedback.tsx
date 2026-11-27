import PrimaryButton from "@/src/components/button/PrimaryButton";
import SelectClientModal from "@/src/components/form/order/SelectClientModal";
import { HapticTab } from "@/src/components/haptic-tab";
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { getCurrentUserEmail } from "@/src/lib/auth-utils";
import { useCrmStore } from "@/src/stores/crmSlice";
import { useInvoiceStore } from "@/src/stores/invoiceSlice";
import { useOrderStore } from "@/src/stores/orderSlice";
import { Client } from "@/src/types/client";
import { ClientFeedback } from "@/src/types/crm";
import {
  CapitalizeFirstName,
  scale,
  scaleFontSize,
  ShowToastMessage,
  spacing,
} from "@/src/utils/random";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import ImageUploadField from "@/src/components/shared/ImageUploadField";
import { ChevronDown, ChevronLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTranslation } from "react-i18next";
import { t as tx, tl } from "@/src/i18n";

const STATUSLIST = [
  {
    label: "Pending Review",
    value: "pending",
  },
  {
    label: "Approved",
    value: "approved",
  },
  {
    label: "Hidden",
    value: "hidden",
  },
];

type InteractiveStarRatingProps = {
  rating: number;
  onRate: (rating: number) => void;
  size?: number;
  inactiveColor?: string;
};

const InteractiveStarRating = ({
  rating,
  onRate,
  size = 24,
  inactiveColor = "black",
}: InteractiveStarRatingProps) => {
  const handlePress = (index: number) => {
    onRate(index === rating ? 1 : index);
  };

  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {Array.from({ length: 5 }, (_, i) => {
        const starValue = i + 1;
        return (
          <TouchableOpacity key={i} onPress={() => handlePress(starValue)}>
            <Ionicons
              name={starValue <= rating ? "star" : "star-outline"}
              size={size}
              color={starValue <= rating ? "gold" : inactiveColor}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const CreateFeedbackScreen = () => {
  const { t: tx } = useTranslation();
  const loading = useCrmStore((state) => state.loading);
  const addFeeback = useCrmStore((state) => state.addFeeback);

  const { isDark } = useTheme();
  const { top } = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : "rgba(54, 65, 83, 1)";
  const labelColor = isDark ? "rgba(160,160,160,1)" : "#4A5565";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "white";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;
  const inputTextColor = isDark ? Colors.text.white : Colors.black;
  const placeholderColor = isDark ? "rgba(100,100,100,1)" : Colors.grayText;
  const dropdownTextColor = isDark ? "rgba(200,200,200,1)" : "rgba(10, 10, 10, 0.5)";
  const dropdownActiveColor = isDark ? Colors.text.white : "rgba(10, 10, 10, 1)";
  const chevronColor = isDark ? "rgba(160,160,160,1)" : Colors.grey;
  const starInactiveColor = isDark ? "rgba(180,180,180,1)" : "black";

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  const [clientModal, setClientModal] = useState(false);
  const toggleClientModal = () => setClientModal((prev) => !prev);
  const [statusModal, setStatusModal] = useState(false);
  const toggleStatusModal = () => setStatusModal((prev) => !prev);
  const [orderModal, setOrderModal] = useState(false);
  const [invoiceModal, setInvoiceModal] = useState(false);

  // Orders and invoices to link the feedback to, like the web
  const orders = useOrderStore((state) => state.orders);
  const invoices = useInvoiceStore((state) => state.invoices);
  useEffect(() => {
    const me = getCurrentUserEmail();
    useOrderStore.getState().getOrdersByTailor(me).catch(() => {});
    useInvoiceStore.getState().getInvoicesByTailor(me).catch(() => {});
  }, []);
  const orderOptions = orders.map((o: any) => ({
    value: String(o.orderNumber || o.id),
    label: `${o.orderNumber || o.id} - ${o.productName || o.garmentDescription || o.description || "Order"}`,
  }));
  const invoiceOptions = invoices.map((i: any) => ({
    value: String(i.invoiceNumber || i.id),
    label: `${i.invoiceNumber || i.id} - \u20a6${Number(i.amount ?? i.total ?? 0).toLocaleString()}`,
  }));
  const orderPicked = (v?: string) => !!v && orderOptions.some((o) => o.value === v);
  const invoicePicked = (v?: string) => !!v && invoiceOptions.some((o) => o.value === v);

  const [data, setData] = useState<ClientFeedback>({
    clientName: "",
    clientEmail: "",
    rating: 5,
    comment: "",
    productName: "",
    orderNumber: "",
    invoiceNumber: "",
    status: "approved",
    isPublic: true,
    tailorId: getCurrentUserEmail(),
  });

  const handleDataChange = (
    field: keyof typeof data,
    value: string | number | boolean,
  ) => {
    setData({ ...data, [field]: value });
    if (error[field as keyof typeof error]) {
      setError((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const [error, setError] = useState({
    clientName: "",
    clientEmail: "",
    comment: "",
    productName: "",
  });

  const validateForm = () => {
    const newErrors = {
      clientName: "",
      clientEmail: "",
      comment: "",
      productName: "",
    };

    if (!data.clientName.trim()) {
      newErrors.clientName = tx("auto.clientNameIsRequired_2cf1");
    }

    if (!data.clientEmail.trim()) {
      newErrors.clientEmail = tx("auto.clientEmailIsRequired_976c");
    } else if (!/\S+@\S+\.\S+/.test(data.clientEmail)) {
      newErrors.clientEmail = tx("auto.pleaseEnterAValidEmail_0802");
    }

    if (!data.comment.trim()) {
      newErrors.comment = tx("auto.feedbackCommentIsRequired_59a4");
    }

    setError(newErrors);
    return Object.values(newErrors).every((v) => v === "");
  };

  const handleCreateFeedback = async () => {
    if (!validateForm()) return;
    try {
      const success = await addFeeback(data);
      if (success) {
        ShowToastMessage({
          title: tx("auto.feedbackCreatedSuccessfully_954e"),
          from: "top",
          preset: "done",
        });
        handleBack();
      }
    } catch (error) {
      console.error("error adding feedback", error);
    }
  };

  const handleBack = () => {
    // No screen to go back to (e.g. the page was opened directly) → go to CRM
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/CRM");
  };

  return (
    <>
      <View style={{ flex: 1, paddingTop: top, backgroundColor: bg }}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <View style={styles.header}>
          <HapticTab
            style={{ width: 32, aspectRatio: 1, justifyContent: "center", alignItems: "center" }}
            onPress={handleBack}
          >
            <ChevronLeft size={scale(20)} color={isDark ? "rgba(200,200,200,1)" : "rgba(54, 65, 83, 1)"} strokeWidth={1.5} />
          </HapticTab>
          <Text style={[styles.reg24, { color: textColor }]}>{tx("auto.createClientFeedback_d4c0")}</Text>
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
              <ImageUploadField
                uri={data.imageUrl}
                onChange={(uri) => handleDataChange("imageUrl", uri)}
                label={tx("auto.photoOptional_fc8f")}
              />
              {/* client picker */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.clients_28e2")}</Text>
                <Pressable
                  style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={toggleClientModal}
                >
                  <Text style={[Styles.reg16, { color: selectedClient ? dropdownActiveColor : dropdownTextColor }]}>
                    {selectedClient ? selectedClient.name : tx("auto.selectAClientFromYour_dbac")}
                  </Text>
                  <ChevronDown size={scale(20)} color={chevronColor} />
                </Pressable>
              </View>

              {/* client name */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.clientName_130c")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={data.clientName}
                  onChangeText={(text) => handleDataChange("clientName", text)}
                  placeholder={tx("auto.enterClientSFullName_29f9")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  keyboardType="default"
                  autoCorrect={false}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.clientName ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.clientName}</Text> : null}
              </View>

              {/* client email */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.clientEmail_d1b1")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={data.clientEmail}
                  onChangeText={(text) => handleDataChange("clientEmail", text)}
                  placeholder={tx("auto.enterClientSEmailAddress_b905")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  keyboardType="email-address"
                  autoCorrect={false}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.clientEmail ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.clientEmail}</Text> : null}
              </View>

              {/* rating */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.rating_6437")}<Text style={styles.red}> *</Text>
                </Text>
                <InteractiveStarRating
                  rating={data.rating}
                  onRate={(rating) => handleDataChange("rating", rating)}
                  size={scale(30)}
                  inactiveColor={starInactiveColor}
                />
              </View>

              {/* comment */}
              <View style={Styles.inputContainer}>
                <Text style={[styles.reg14, { color: labelColor }]}>
                  {tx("auto.feedbackComment_d14b")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={data.comment}
                  onChangeText={(text) => handleDataChange("comment", text)}
                  placeholder={tx("auto.shareYourExperienceWithOur_5b3a")}
                  placeholderTextColor={placeholderColor}
                  keyboardType="default"
                  multiline
                  style={[Styles.input, { height: 80, textAlignVertical: "top", paddingTop: spacing(15), paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.comment ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.comment}</Text> : null}
              </View>

              {/* product */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.productService_8b9c")}
                </Text>
                <TextInput
                  value={data.productName}
                  onChangeText={(text) => handleDataChange("productName", text)}
                  placeholder={tx("auto.eGCustomWeddingGown_ea89")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="done"
                  autoCorrect={true}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.productName ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.productName}</Text> : null}
              </View>

              {/* order (optional): pick one, or type the number */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.selectOrderOptional_7a00")}</Text>
                <Pressable style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]} onPress={() => setOrderModal(true)}>
                  <Text style={[Styles.reg16, { color: orderPicked(data.orderNumber) ? dropdownActiveColor : dropdownTextColor }]} numberOfLines={1}>
                    {orderPicked(data.orderNumber)
                      ? orderOptions.find((o) => o.value === data.orderNumber)?.label
                      : tl("Select order")}
                  </Text>
                  <ChevronDown size={scale(20)} color={chevronColor} />
                </Pressable>
              </View>
              {!orderPicked(data.orderNumber) && (
                <View style={Styles.inputContainer}>
                  <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.orderNumberManualEntry_4e78")}</Text>
                  <TextInput
                    value={data.orderNumber}
                    onChangeText={(text) => handleDataChange("orderNumber", text)}
                    placeholder={tx("auto.eGOrd2023001_6c4b")}
                    placeholderTextColor={placeholderColor}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                  />
                </View>
              )}

              {/* invoice (optional): pick one, or type the number */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.selectInvoiceOptional_f914")}</Text>
                <Pressable style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]} onPress={() => setInvoiceModal(true)}>
                  <Text style={[Styles.reg16, { color: invoicePicked(data.invoiceNumber) ? dropdownActiveColor : dropdownTextColor }]} numberOfLines={1}>
                    {invoicePicked(data.invoiceNumber)
                      ? invoiceOptions.find((o) => o.value === data.invoiceNumber)?.label
                      : tl("Select invoice")}
                  </Text>
                  <ChevronDown size={scale(20)} color={chevronColor} />
                </Pressable>
              </View>
              {!invoicePicked(data.invoiceNumber) && (
                <View style={Styles.inputContainer}>
                  <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.invoiceNumberManualEntry_c3dd")}</Text>
                  <TextInput
                    value={data.invoiceNumber}
                    onChangeText={(text) => handleDataChange("invoiceNumber", text)}
                    placeholder={tx("auto.eGInv2023001_6868")}
                    placeholderTextColor={placeholderColor}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                  />
                </View>
              )}

              {/* status */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.status_bae7")}</Text>
                <Pressable
                  style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={toggleStatusModal}
                >
                  <Text style={[Styles.reg16, { color: dropdownActiveColor }]}>
                    {tl(STATUSLIST.find((x) => x.value === data.status)?.label ?? CapitalizeFirstName(data.status))}
                  </Text>
                  <ChevronDown size={scale(20)} color={chevronColor} />
                </Pressable>
              </View>

              {/* public review switch */}
              <View style={[styles.row, { gap: spacing(12) }]}>
                <Text style={[Styles.reg16, { color: dropdownActiveColor, flex: 1 }]}>{tx("auto.makeThisReviewPublic_63da")}</Text>
                <Switch
                  value={data.isPublic !== false}
                  onValueChange={(v) => handleDataChange("isPublic", v)}
                  trackColor={{ true: Colors.primary }}
                />
              </View>

              <View style={styles.button}>
                <PrimaryButton title={tx("auto.addFeedback_5981")} onPress={handleCreateFeedback} loading={loading} props={{ disabled: loading }} />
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
            setData((prev) => ({
              ...prev,
              clientName: client.name,
              clientEmail: client?.email ?? "",
            }));
          }}
          onClose={() => setClientModal(false)}
        />
      )}
      {orderModal && (
        <SelectFilterModal
          data={[{ value: "", label: "Select order" }, ...orderOptions]}
          visible={orderModal}
          handleOption={(option) => handleDataChange("orderNumber", option)}
          selected={data.orderNumber}
          onClose={() => setOrderModal(false)}
        />
      )}
      {invoiceModal && (
        <SelectFilterModal
          data={[{ value: "", label: "Select invoice" }, ...invoiceOptions]}
          visible={invoiceModal}
          handleOption={(option) => handleDataChange("invoiceNumber", option)}
          selected={data.invoiceNumber}
          onClose={() => setInvoiceModal(false)}
        />
      )}
      {statusModal && (
        <SelectFilterModal
          data={STATUSLIST}
          visible={statusModal}
          handleOption={(option) => {
            handleDataChange("status", option);
          }}
          selected={data.status}
          onClose={() => setStatusModal(false)}
        />
      )}
    </>
  );
};

export default CreateFeedbackScreen;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "flex-start",
    gap: spacing(8),
  },
  col: {
    gap: spacing(4),
  },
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
  reg30: {
    fontFamily: "regular",
    fontSize: scaleFontSize(30),
    color: "white",
    lineHeight: 36,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    gap: spacing(18),
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  gapRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: spacing(14),
  },
  red: {
    color: "rgba(251, 44, 54, 1)",
  },
  button: {
    flex: 1,
    justifyContent: "flex-end",
  },
});
