import PrimaryButton from "@/src/components/button/PrimaryButton";
import SelectClientModal from "@/src/components/form/order/SelectClientModal";
import { HapticTab } from "@/src/components/haptic-tab";
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { getCurrentUserEmail } from "@/src/lib/auth-utils";
import { GenerateOrderId } from "@/src/lib/order";
import { useClientStore } from "@/src/stores/clientSlice";
import { EntryMoney } from "@/src/components/shared/MoneyAmount";
import { useDisplayCurrency } from "@/src/hooks/useDisplayCurrency";
import { useOrderStore } from "@/src/stores/orderSlice";
import { Client } from "@/src/types/client";
import { Order } from "@/src/types/Order";
import {
  extractClientMeasurements,
  scale,
  scaleFontSize,
  spacing,
} from "@/src/utils/random";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronDown, ChevronLeft, Plus, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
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
import DateField from "@/src/components/shared/DateField";

import { useTranslation } from "react-i18next";
import { t as tx, tl } from "@/src/i18n";

// Same choices as the web order form (NewOrderPanel)
const ORDER_TYPES = [
  { value: "wedding_gown", label: "Wedding Gown" },
  { value: "evening_dress", label: "Evening Dress" },
  { value: "casual_wear", label: "Casual Wear" },
  { value: "traditional_wear", label: "Traditional Wear" },
  { value: "suit", label: "Suit" },
  { value: "alterations", label: "Alterations" },
  { value: "custom_design", label: "Custom Design" },
];

const FABRIC_TYPES = [
  { value: "silk", label: "Silk" },
  { value: "satin", label: "Satin" },
  { value: "chiffon", label: "Chiffon" },
  { value: "lace", label: "Lace" },
  { value: "cotton", label: "Cotton" },
  { value: "wool", label: "Wool" },
  { value: "polyester", label: "Polyester" },
  { value: "tulle", label: "Tulle" },
  { value: "organza", label: "Organza" },
];

// The web saves the order type as one of the design categories
const orderTypeToCategory = (orderType: string) => {
  switch (orderType) {
    case "wedding_gown":
    case "evening_dress":
      return "Dresses";
    case "casual_wear":
      return "Tops";
    case "traditional_wear":
    case "suit":
      return "Uniforms";
    default:
      return "Others";
  }
};

/** The other way round, for editing. Several types share a category, so this is a best guess. */
const categoryToOrderType = (saved?: string) => {
  if (!saved) return "";
  if (ORDER_TYPES.some((o) => o.value === saved)) return saved;
  switch (saved) {
    case "Dresses":
      return "evening_dress";
    case "Tops":
      return "casual_wear";
    case "Uniforms":
      return "traditional_wear";
    default:
      return "custom_design";
  }
};

type MeasurementRow = { id: number; field: string; value: string };
/** saved = the price as it was loaded, so an untouched price keeps its exact Naira value */
type SavedMoney = { text: string; naira: number };
type ExtraItem = { id: number; name: string; price: string; saved?: SavedMoney };
type SavedForm = { orderType: string; base: SavedMoney; deposit: SavedMoney; measurements: string };

const rowsKey = (rows: MeasurementRow[]) => JSON.stringify(rows.map((r) => [r.field, r.value]));

const num = (v: string) => {
  const n = parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

let rowId = Date.now();
const nextId = () => ++rowId;

/** Client measurements (an object) → editable rows; empty values are left out */
const measurementRows = (client?: Client | null): MeasurementRow[] => {
  const m = client ? (extractClientMeasurements(client) as Record<string, unknown>) : {};
  const rows = Object.entries(m || {})
    .filter(([k, v]) => k !== "notes" && v !== undefined && v !== null && String(v).trim() !== "" && !isNaN(parseFloat(String(v))))
    .map(([field, value]) => ({ id: nextId(), field, value: String(value) }));
  return rows.length ? rows : [{ id: nextId(), field: "", value: "" }];
};

/** New order, or (with an orderId) editing one. The key gives every order a fresh form. */
const CreateOrderScreen = () => {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  return <OrderForm key={orderId || "new"} orderId={orderId} />;
};

const OrderForm = ({ orderId }: { orderId?: string }) => {
  const { t: tx } = useTranslation();
  const { clientId } = useLocalSearchParams<{ clientId?: string }>();
  // "any": orders carry extra fields (basePrice, additionalItems...) that the type doesn't list
  const editing: any = useOrderStore((state) => (orderId ? state.orders.find((o) => o.id === orderId) : undefined));
  const clients = useClientStore((state) => state.clients);
  const foundClient = clients.find((prev) => prev.id === clientId?.toString());

  const saveOrder = useOrderStore((state) => state.saveOrder);
  const { symbol, toNaira, fromNaira, isForeign, ngnPerUnit, blockUntilRate } = useDisplayCurrency();
  const loading = useOrderStore((state) => state.loading);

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
  const detailBoxBg = isDark ? "rgba(13,40,80,0.5)" : "rgba(239, 246, 255, 1)";
  const detailBoxBorder = isDark ? "rgba(30,80,160,0.4)" : "rgba(190, 219, 255, 1)";
  const summaryBoxBg = isDark ? "rgba(80,60,0,0.3)" : "rgba(254, 230, 133, 0.3)";
  const summaryBoxBorder = isDark ? "rgba(120,90,0,0.3)" : "rgba(254, 230, 133, 0.3)";
  const summaryTitleColor = isDark ? "rgba(255,190,80,1)" : "rgba(123, 51, 6, 1)";

  const inputStyle = [
    Styles.input,
    { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor },
  ];
  const dropStyle = [Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }];
  const errorText = (msg?: string) =>
    msg ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{msg}</Text> : null;

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientModal, setClientModal] = useState(false);
  const [picker, setPicker] = useState<"orderType" | "fabric" | null>(null);

  const [form, setForm] = useState({
    clientName: "",
    clientEmail: "",
    clientPhone: "",
    orderType: "",
    designStyleName: "",
    fabric: "",
    quantity: "",
    dueDate: "",
    basePrice: "",
    depositPaid: "",
    specialInstructions: "",
  });
  const [measurements, setMeasurements] = useState<MeasurementRow[]>([{ id: nextId(), field: "", value: "" }]);
  const [extraItems, setExtraItems] = useState<ExtraItem[]>([]);
  const [error, setError] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<SavedForm | null>(null);

  // Editing: fill the form once, when the order (and the exchange rate, if needed) is ready
  useEffect(() => {
    if (!editing || saved || (isForeign && !ngnPerUnit)) return;
    const money = (naira: number): SavedMoney => ({ naira, text: naira ? fromNaira(naira) : "" });
    const items: ExtraItem[] = (Array.isArray(editing.additionalItems) ? editing.additionalItems : []).map((it: any) => {
      const price = money(Number(it?.price) || 0);
      return { id: nextId(), name: String(it?.name ?? ""), price: price.text, saved: price };
    });
    const itemsNaira = items.reduce((sum, it) => sum + (it.saved?.naira ?? 0), 0);
    const base = money(Number(editing.basePrice) || Math.max((Number(editing.price) || 0) - itemsNaira, 0));
    const paid = money(Number(editing.depositPaid) || Number(editing.deposit) || 0);
    const orderType = categoryToOrderType(editing.garmentType || editing.category);
    const rows: MeasurementRow[] = Object.entries(editing.measurements ?? {})
      .filter(([, v]) => (typeof v === "string" || typeof v === "number") && String(v).trim() !== "")
      .map(([field, v]) => ({ id: nextId(), field, value: String(v) }));
    const measurementList = rows.length ? rows : [{ id: nextId(), field: "", value: "" }];

    /* eslint-disable react-hooks/set-state-in-effect */
    setForm({
      clientName: editing.clientName ?? "",
      clientEmail: editing.clientEmail ?? "",
      clientPhone: editing.clientPhone ?? "",
      orderType,
      designStyleName: editing.garmentDescription || editing.name || "",
      fabric: editing.fabric ?? "",
      quantity: String(editing.quantity || 1),
      dueDate: String(editing.dueDate ?? "").slice(0, 10),
      basePrice: base.text,
      depositPaid: paid.text,
      specialInstructions: editing.specialInstructions || editing.notes || "",
    });
    setMeasurements(measurementList);
    setExtraItems(items);
    setSelectedClient(clients.find((c) => c.id === editing.clientId) ?? null);
    setSaved({ orderType, base, deposit: paid, measurements: rowsKey(measurementList) });
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, saved, isForeign, ngnPerUnit]);

  /** What was typed, in Naira. Text that wasn't changed keeps its exact saved value. */
  const nairaOf = (text: string, before?: SavedMoney) =>
    before && before.text === text ? before.naira : (toNaira(num(text)) ?? 0);

  const setField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error[field]) setError((prev) => ({ ...prev, [field]: "" }));
  };

  const pickClient = (client: Client) => {
    setSelectedClient(client);
    setForm((prev) => ({
      ...prev,
      clientName: client?.name || "",
      clientEmail: client?.email || "",
      clientPhone: client?.phone || "",
    }));
    setMeasurements(measurementRows(client));
    setError((prev) => ({ ...prev, clientName: "", clientEmail: "", clientPhone: "" }));
  };

  // Opened from a client's page
  useEffect(() => {
    if (foundClient && !selectedClient) pickClient(foundClient);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foundClient]);

  const itemsTotal = extraItems.reduce((sum, item) => sum + num(item.price), 0);
  const totalAmount = num(form.basePrice) + itemsTotal;
  const deposit = num(form.depositPaid);

  const validateForm = () => {
    const e: Record<string, string> = {};
    // Picking a client is optional; without one, the client's details are required
    if (!selectedClient && !form.clientName.trim()) e.clientName = tx("auto.clientNameIsRequiredWhen_03b7");
    if (!selectedClient && !form.clientEmail.trim() && !(editing && !editing.clientEmail)) e.clientEmail = tx("auto.clientEmailIsRequiredWhen_f67d");
    if (!selectedClient && !form.clientPhone.trim() && !(editing && !editing.clientPhone)) e.clientPhone = tx("auto.clientPhoneIsRequiredWhen_e348");
    if (!form.orderType) e.orderType = tx("auto.orderTypeIsRequired_09e1");
    if (!form.designStyleName.trim()) e.designStyleName = tx("auto.designStyleNameIsRequired_8df7");
    // an older order saved without some details can still be edited
    if (!form.fabric && !(editing && !editing.fabric)) e.fabric = tx("auto.fabricTypeIsRequired_526b");
    if (!form.quantity || num(form.quantity) <= 0) e.quantity = tx("auto.validQuantityIsRequired_3cb2");
    if (!form.dueDate && !(editing && !editing.dueDate)) e.dueDate = tx("auto.deliveryDateIsRequired_c596");
    if (!form.basePrice || num(form.basePrice) <= 0) e.basePrice = tx("auto.validBasePriceIsRequired_ecd5");
    if (deposit < 0) e.depositPaid = tx("auto.depositCannotBeNegative_d7f8");
    else if (deposit > totalAmount) e.depositPaid = tx("auto.depositCannotBeGreaterThan_5b85");
    setError(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (orderId && !saved) return; // still loading the order
    if (!validateForm() || blockUntilRate()) return;

    try {
      const preparedItems = extraItems
        .filter((item) => item.name.trim() && item.price !== "")
        .map((item) => ({ name: item.name.trim(), price: nairaOf(item.price, item.saved) }));
      const base = nairaOf(form.basePrice, saved?.base);
      const depositNaira = nairaOf(form.depositPaid, saved?.deposit);
      const totalPrice = base + preparedItems.reduce((sum, item) => sum + item.price, 0);

      // Measurements are saved as { field: number }, like the web
      const savedMeasurements: Record<string, number> = {};
      measurements.forEach(({ field, value }) => {
        const n = parseFloat(value);
        if (field.trim() && value.trim() && !isNaN(n)) savedMeasurements[field.trim()] = n;
      });

      const now = new Date().toISOString();
      if (orderId) {
        // Only what this form changes: the status, order date and owner stay as they are
        const changes: any = {
          id: orderId,
          clientId: selectedClient?.id || (form.clientName.trim() === (editing?.clientName ?? "").trim() ? editing?.clientId || "" : ""),
          clientName: form.clientName.trim(),
          clientPhone: form.clientPhone.trim(),
          clientEmail: form.clientEmail.trim(),
          garmentDescription: form.designStyleName.trim(),
          name: form.designStyleName.trim(),
          fabric: form.fabric,
          quantity: num(form.quantity) || 1,
          dueDate: form.dueDate,
          basePrice: base,
          additionalItems: preparedItems,
          price: totalPrice,
          deposit: depositNaira,
          depositPaid: depositNaira,
          balance: totalPrice - depositNaira,
          balanceDue: totalPrice - depositNaira,
          specialInstructions: form.specialInstructions.trim(),
          paymentStatus: depositNaira >= totalPrice ? "paid" : depositNaira > 0 ? "partial" : "unpaid",
          updatedAt: now,
        };
        if (form.orderType !== saved?.orderType) changes.garmentType = orderTypeToCategory(form.orderType);
        if (rowsKey(measurements) !== saved?.measurements) changes.measurements = savedMeasurements;
        if (await saveOrder(changes)) handleBack();
        return;
      }

      const payload = {
        id: GenerateOrderId(),
        clientId: selectedClient?.id || "",
        clientName: form.clientName.trim(),
        clientPhone: form.clientPhone.trim(),
        clientEmail: form.clientEmail.trim(),
        garmentType: orderTypeToCategory(form.orderType),
        garmentDescription: form.designStyleName.trim(),
        name: form.designStyleName.trim(),
        fabric: form.fabric,
        color: "",
        quantity: num(form.quantity) || 1,
        measurements: savedMeasurements,
        dueDate: form.dueDate,
        orderDate: now,
        basePrice: base,
        additionalItems: preparedItems,
        price: totalPrice,
        deposit: depositNaira,
        depositPaid: depositNaira,
        balance: totalPrice - depositNaira,
        balanceDue: totalPrice - depositNaira,
        specialInstructions: form.specialInstructions.trim(),
        status: "in-progress",
        paymentStatus: depositNaira >= totalPrice ? "paid" : depositNaira > 0 ? "partial" : "unpaid",
        tailorId: getCurrentUserEmail(),
        userEmail: getCurrentUserEmail(),
        createdAt: now,
        updatedAt: now,
      } as unknown as Order;

      if (await saveOrder(payload)) handleBack();
    } catch (err) {
      console.error("Error saving order", err);
    }
  };

  const handleBack = () => {
    if (orderId && router.canGoBack()) {
      router.back(); // to the order being edited
      return;
    }
    router.replace("/(tabs)/Orders");
  };

  const optionLabel = (list: { value: string; label: string }[], value: string) =>
    list.find((o) => o.value === value)?.label ?? value;

  return (
    <>
      <View style={{ flex: 1, paddingTop: top, backgroundColor: bg }}>
        <StatusBar style={isDark ? "light" : "dark"} />

        <View style={styles.header}>
          <HapticTab style={{ width: 32, aspectRatio: 1, justifyContent: "center", alignItems: "center" }} onPress={handleBack}>
            <ChevronLeft size={scale(20)} color={isDark ? "rgba(200,200,200,1)" : "rgba(54, 65, 83, 1)"} strokeWidth={1.5} />
          </HapticTab>
          <Text style={[styles.reg24, { color: textColor }]}>{orderId ? tl("Edit order") : tx("auto.createOrder_f69d")}</Text>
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
              {/* Client (optional) */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.clientOptional_4042")}</Text>
                <Pressable style={dropStyle} onPress={() => setClientModal(true)}>
                  <Text style={[Styles.reg16, { color: selectedClient ? dropdownActiveColor : dropdownTextColor }]}>
                    {selectedClient ? selectedClient.name : tx("auto.selectAClient_b222")}
                  </Text>
                  {selectedClient ? (
                    <HapticTab onPress={() => setSelectedClient(null)}>
                      <X size={scale(18)} color={chevronColor} />
                    </HapticTab>
                  ) : (
                    <ChevronDown size={scale(20)} color={chevronColor} />
                  )}
                </Pressable>
              </View>

              {/* Client details */}
              <View style={[styles.detailBox, { backgroundColor: detailBoxBg, borderColor: detailBoxBorder }]}>
                <Text style={[Styles.med14, { color: textColor }]}>{tx("auto.newClientDetails_7661")}</Text>
                <View style={Styles.inputContainer}>
                  <Text style={[Styles.label, { color: labelColor }]}>
                    {tx("auto.name_d145")}<Text style={styles.red}> *</Text>
                  </Text>
                  <TextInput
                    value={form.clientName}
                    onChangeText={(t) => setField("clientName", t)}
                    placeholder={tx("auto.eGAdunzeOkonkwo_f1cb")}
                    placeholderTextColor={placeholderColor}
                    autoCorrect={false}
                    style={inputStyle}
                  />
                  {errorText(error.clientName)}
                </View>
                <View style={Styles.inputContainer}>
                  <Text style={[Styles.label, { color: labelColor }]}>
                    {tx("auto.email_604e")}<Text style={styles.red}> *</Text>
                  </Text>
                  <TextInput
                    value={form.clientEmail}
                    onChangeText={(t) => setField("clientEmail", t)}
                    placeholder={tx("auto.eGAdunzeExampleCom_f481")}
                    placeholderTextColor={placeholderColor}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={inputStyle}
                  />
                  {errorText(error.clientEmail)}
                </View>
                <View style={Styles.inputContainer}>
                  <Text style={[Styles.label, { color: labelColor }]}>
                    {tx("auto.phone_187a")}<Text style={styles.red}> *</Text>
                  </Text>
                  <TextInput
                    value={form.clientPhone}
                    onChangeText={(t) => setField("clientPhone", t)}
                    placeholder={tx("auto.eG234801234_527b")}
                    placeholderTextColor={placeholderColor}
                    keyboardType="phone-pad"
                    autoCorrect={false}
                    style={inputStyle}
                  />
                  {errorText(error.clientPhone)}
                </View>
              </View>

              {/* Order type */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.orderType_b80b")}<Text style={styles.red}> *</Text>
                </Text>
                <Pressable style={dropStyle} onPress={() => setPicker("orderType")}>
                  <Text style={[Styles.reg16, { color: form.orderType ? dropdownActiveColor : dropdownTextColor }]}>
                    {form.orderType ? tl(optionLabel(ORDER_TYPES, form.orderType)) : tl("Select order")}
                  </Text>
                  <ChevronDown size={scale(20)} color={chevronColor} />
                </Pressable>
                {errorText(error.orderType)}
              </View>

              {/* Design / style name */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.designStyleName_d3de")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={form.designStyleName}
                  onChangeText={(t) => setField("designStyleName", t)}
                  placeholder={tx("auto.eGElegantWeddingGown_52db")}
                  placeholderTextColor={placeholderColor}
                  autoCorrect={false}
                  style={inputStyle}
                />
                {errorText(error.designStyleName)}
              </View>

              {/* Fabric + quantity */}
              <View style={[styles.row, { gap: spacing(20), alignItems: "flex-start" }]}>
                <View style={[Styles.inputContainer, { flex: 1 }]}>
                  <Text style={[Styles.label, { color: labelColor }]}>
                    {tx("auto.fabricType_ce68")}<Text style={styles.red}> *</Text>
                  </Text>
                  <Pressable style={dropStyle} onPress={() => setPicker("fabric")}>
                    <Text style={[Styles.reg16, { color: form.fabric ? dropdownActiveColor : dropdownTextColor }]}>
                      {form.fabric ? tl(optionLabel(FABRIC_TYPES, form.fabric)) : tl("Select fabric")}
                    </Text>
                    <ChevronDown size={scale(20)} color={chevronColor} />
                  </Pressable>
                  {errorText(error.fabric)}
                </View>

                <View style={[Styles.inputContainer, { flex: 1 }]}>
                  <Text style={[Styles.label, { color: labelColor }]}>
                    {tx("auto.quantityYards_7c3a")}<Text style={styles.red}> *</Text>
                  </Text>
                  <TextInput
                    value={form.quantity}
                    onChangeText={(t) => setField("quantity", t.replace(/[^0-9.]/g, ""))}
                    placeholder={tx("auto.eG5_9b53")}
                    placeholderTextColor={placeholderColor}
                    keyboardType="decimal-pad"
                    style={inputStyle}
                  />
                  {errorText(error.quantity)}
                </View>
              </View>

              {/* Measurements (optional): name + value, like the web */}
              <View style={{ gap: spacing(10) }}>
                <View style={styles.row}>
                  <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.measurementsOptional_d737")}</Text>
                  <HapticTab
                    style={styles.addBtn}
                    onPress={() => setMeasurements((prev) => [...prev, { id: nextId(), field: "", value: "" }])}
                  >
                    <Plus size={scale(14)} color={Colors.primary} />
                    <Text style={[Styles.reg14, { color: Colors.primary }]}>{tx("auto.addMeasurement_7891")}</Text>
                  </HapticTab>
                </View>
                {measurements.map((m) => (
                  <View key={m.id} style={[styles.row, { gap: spacing(8) }]}>
                    <TextInput
                      value={m.field}
                      onChangeText={(t) => setMeasurements((prev) => prev.map((x) => (x.id === m.id ? { ...x, field: t } : x)))}
                      placeholder={tx("auto.fieldNameEGBust_83a0")}
                      placeholderTextColor={placeholderColor}
                      style={[inputStyle, { flex: 1.4 }]}
                    />
                    <TextInput
                      value={m.value}
                      onChangeText={(t) =>
                        setMeasurements((prev) => prev.map((x) => (x.id === m.id ? { ...x, value: t.replace(/[^0-9.]/g, "") } : x)))
                      }
                      placeholder={tx("auto.valueInches_f5da")}
                      placeholderTextColor={placeholderColor}
                      keyboardType="decimal-pad"
                      style={[inputStyle, { flex: 1 }]}
                    />
                    <HapticTab
                      style={styles.removeBtn}
                      onPress={() =>
                        setMeasurements((prev) => {
                          const next = prev.filter((x) => x.id !== m.id);
                          return next.length ? next : [{ id: nextId(), field: "", value: "" }];
                        })
                      }
                    >
                      <X size={scale(18)} color={chevronColor} />
                    </HapticTab>
                  </View>
                ))}
              </View>

              {/* Delivery date */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.deliveryDate_7e86")}<Text style={styles.red}> *</Text>
                </Text>
                <DateField
                  value={form.dueDate}
                  onChange={(d) => setField("dueDate", d)}
                  placeholder={tx("auto.selectDate_b84a")}
                  colors={{ bg: inputBg, border: inputBorder, text: dropdownActiveColor, placeholder: dropdownTextColor, icon: chevronColor }}
                />
                {errorText(error.dueDate)}
              </View>

              {/* Pricing */}
              <View style={[styles.summaryBox, { backgroundColor: summaryBoxBg, borderColor: summaryBoxBorder }]}>
                <Text style={[Styles.med14, { color: summaryTitleColor }]}>{tx("auto.pricing_a0d9")}</Text>

                <View style={[styles.row, { gap: spacing(20), alignItems: "flex-start" }]}>
                  <View style={[Styles.inputContainer, { flex: 1 }]}>
                    <Text style={[Styles.label, { color: labelColor }]}>
                      {tx("auto.basePrice_1698")}{symbol})<Text style={styles.red}> *</Text>
                    </Text>
                    <TextInput
                      value={form.basePrice}
                      onChangeText={(t) => setField("basePrice", t.replace(/[^0-9.]/g, ""))}
                      placeholder={tx("auto.eG50000_d1af")}
                      placeholderTextColor={placeholderColor}
                      keyboardType="decimal-pad"
                      style={inputStyle}
                    />
                    {errorText(error.basePrice)}
                  </View>

                  <View style={[Styles.inputContainer, { flex: 1 }]}>
                    <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.depositPaid_b41f")}{symbol})</Text>
                    <TextInput
                      value={form.depositPaid}
                      onChangeText={(t) => setField("depositPaid", t.replace(/[^0-9.]/g, ""))}
                      placeholder={tx("auto.eG25000_6a2b")}
                      placeholderTextColor={placeholderColor}
                      keyboardType="decimal-pad"
                      style={inputStyle}
                    />
                    {errorText(error.depositPaid)}
                  </View>
                </View>

                {/* Additional items */}
                <View style={{ gap: spacing(8) }}>
                  <View style={styles.row}>
                    <Text style={[Styles.med14, { color: inputTextColor }]}>{tx("auto.additionalItems_407e")}</Text>
                    <HapticTab
                      style={styles.addBtn}
                      onPress={() => setExtraItems((prev) => [...prev, { id: nextId(), name: "", price: "" }])}
                    >
                      <Plus size={scale(14)} color={Colors.primary} />
                      <Text style={[Styles.reg14, { color: Colors.primary }]}>{tx("auto.addItem_4dba")}</Text>
                    </HapticTab>
                  </View>
                  {extraItems.length === 0 ? (
                    <Text style={[Styles.reg12, { color: labelColor }]}>{tx("auto.noAdditionalItemsAddedClick_7e75")}</Text>
                  ) : (
                    extraItems.map((item) => (
                      <View key={item.id} style={[styles.row, { gap: spacing(8) }]}>
                        <TextInput
                          value={item.name}
                          onChangeText={(t) => setExtraItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, name: t } : x)))}
                          placeholder={tx("auto.itemName_b56b")}
                          placeholderTextColor={placeholderColor}
                          style={[inputStyle, { flex: 1.4 }]}
                        />
                        <TextInput
                          value={item.price}
                          onChangeText={(t) =>
                            setExtraItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, price: t.replace(/[^0-9.]/g, "") } : x)))
                          }
                          placeholder={`${tx("auto.price_40f8")}${symbol})`}
                          placeholderTextColor={placeholderColor}
                          keyboardType="decimal-pad"
                          style={[inputStyle, { flex: 1 }]}
                        />
                        <HapticTab
                          style={styles.removeBtn}
                          onPress={() => setExtraItems((prev) => prev.filter((x) => x.id !== item.id))}
                        >
                          <X size={scale(18)} color={chevronColor} />
                        </HapticTab>
                      </View>
                    ))
                  )}
                </View>

                <View
                  style={[
                    styles.col,
                    { paddingBottom: spacing(8), borderBottomWidth: 1.5, borderBottomColor: isDark ? "rgba(120,90,0,0.4)" : "rgba(255, 210, 48, 0.3)" },
                  ]}
                >
                  <View style={styles.row}>
                    <Text style={[Styles.reg14, { color: inputTextColor }]}>{tx("auto.totalAmount_a10e")}</Text>
                    <EntryMoney amount={totalAmount} color={inputTextColor} align="end" />
                  </View>
                  <View style={styles.row}>
                    <Text style={[Styles.reg14, { color: inputTextColor }]}>{tx("auto.deposit_b8ca")}</Text>
                    <EntryMoney amount={deposit} color={inputTextColor} align="end" />
                  </View>
                </View>
                <View style={styles.row}>
                  <Text style={[Styles.reg14, { color: inputTextColor }]}>{tx("auto.balance_802d")}</Text>
                  <EntryMoney amount={totalAmount - deposit} color={inputTextColor} align="end" />
                </View>
              </View>

              {/* Special instructions */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.specialInstructionsNotes_7ea3")}</Text>
                <TextInput
                  value={form.specialInstructions}
                  onChangeText={(t) => setField("specialInstructions", t)}
                  placeholder={tx("auto.anySpecialRequirementsModificati_d888")}
                  placeholderTextColor={placeholderColor}
                  multiline
                  style={[inputStyle, { height: 100, textAlignVertical: "top", paddingTop: spacing(15) }]}
                />
              </View>

              <View style={styles.button}>
                <PrimaryButton title={orderId ? tl("Save changes") : tx("auto.createOrder_0289")} onPress={handleSave} loading={loading} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {clientModal && (
        <SelectClientModal visible={clientModal} handleOption={(client) => pickClient(client)} onClose={() => setClientModal(false)} />
      )}
      {picker && (
        <SelectFilterModal
          data={picker === "orderType" ? ORDER_TYPES : FABRIC_TYPES}
          visible={!!picker}
          handleOption={(option) => setField(picker === "orderType" ? "orderType" : "fabric", option)}
          selected={picker === "orderType" ? form.orderType : form.fabric}
          onClose={() => setPicker(null)}
        />
      )}
    </>
  );
};

export default CreateOrderScreen;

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
    gap: spacing(14),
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
  detailBox: {
    padding: spacing(17),
    borderWidth: 1.1,
    borderRadius: 16,
    gap: spacing(12),
  },
  summaryBox: {
    marginTop: spacing(10),
    padding: spacing(17),
    borderWidth: 1.1,
    borderRadius: 16,
    gap: spacing(10),
  },
  button: {
    flex: 1,
    justifyContent: "flex-end",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(4),
    paddingVertical: spacing(4),
  },
  removeBtn: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
});
