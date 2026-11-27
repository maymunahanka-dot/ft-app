import PrimaryButton from "@/src/components/button/PrimaryButton";
import { HapticTab } from "@/src/components/haptic-tab";
import { formatFirestoreTimestampToISO } from "@/src/components/invoice/util";
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { useDisplayCurrency } from "@/src/hooks/useDisplayCurrency";
import { useFinanceStore } from "@/src/stores/financeSlice";
import { categoryOf, PAYMENT_METHODS, paymentLabel, TRANSACTION_CATEGORIES } from "@/src/lib/transactionOptions";
import { Expense, Income, TransactionType } from "@/src/types/finance";
import {
  CapitalizeFirstName,
  formatPrice,
  GetDetailedDate,
  scale,
  scaleFontSize,
  spacing,
} from "@/src/utils/random";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calendar,
  ChevronDown,
  ChevronLeft,
  Trash2,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import DatePicker from "react-native-date-picker";

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";

import { tl } from "@/src/i18n";
const Types = [
  { label: "Income", value: "income" },
  { label: "Expenses", value: "expense" },
];

// Same category and payment lists as the web, for both income and expenses
const CategoryList = TRANSACTION_CATEGORIES;
const PaymentList = PAYMENT_METHODS;

const parseAmount = (value: string) => {
  if (!value) return NaN;
  return Number(value.replace(/,/g, "").trim());
};

const EditTransactionScreen = () => {
  const { t: tx } = useTranslation();
  const { id } = useLocalSearchParams();
  const transactionId = id.toString();

  const loading = useFinanceStore((state) => state.loading);
  const incomes = useFinanceStore((state) => state.income);
  const expenses = useFinanceStore((state) => state.expenses);
  const deleteTransaction = useFinanceStore((state) => state.deleteTransaction);
  const editTransaction = useFinanceStore((state) => state.editTransaction);
  const { symbol, toNaira, blockUntilRate, currency, usdToNgn } = useDisplayCurrency();
  const amountTouched = useRef(false);
  const converted = useRef(false);
  const transaction = [...incomes, ...expenses].find((prev) => prev.id === transactionId);

  const { isDark } = useTheme();
  const { top } = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : "rgba(54, 65, 83, 1)";
  const labelColor = isDark ? "rgba(160,160,160,1)" : "#4A5565";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "white";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;
  const inputTextColor = isDark ? Colors.text.white : Colors.black;
  const placeholderColor = isDark ? "rgba(100,100,100,1)" : Colors.grayText;
  const dropdownActiveColor = isDark ? Colors.text.white : "rgba(10, 10, 10, 1)";
  const chevronColor = isDark ? "rgba(160,160,160,1)" : Colors.grey;
  const inactiveBorder = isDark ? "rgba(255,255,255,0.12)" : "rgba(229, 231, 235, 1)";
  const inactiveText = isDark ? "rgba(100,100,100,1)" : "rgba(160, 160, 160, 1)";

  const [paymentModal, setPaymentModal] = useState(false);
  const [categoryModal, setCategoryModal] = useState(false);
  const toggleCategoryModal = () => setCategoryModal((prev) => !prev);
  const [showPicker, setShowPicker] = useState(false);

  const [selectedType, setSelectedType] = useState<TransactionType>(
    (transaction?.type.toLowerCase() as any) ?? "income",
  );
  const [transactionDetails, setTransactionDetails] = useState<any>({
    id: transaction?.id ?? "",
    description: transaction?.description ?? "",
    type: transaction?.type ?? selectedType,
    amount: transaction?.amount ?? 0,
    category: categoryOf(transaction),
    paymentMethod: (transaction as any)?.paymentMethod || "Cash",
    reference: (transaction as any)?.reference ?? "",
    date: transaction?.date ? formatFirestoreTimestampToISO(transaction.date as any) : new Date().toISOString(),
    notes: transaction?.notes ?? "",
    userEmail: transaction?.userEmail ?? "",
    createdAt: transaction?.createdAt ?? "",
    updatedAt: transaction?.updatedAt ?? "",
  });

  const [error, setError] = useState({ amount: "", category: "", date: "", description: "" });

  useEffect(() => {
    if (converted.current || amountTouched.current || currency === "NGN" || !usdToNgn || !transaction) return;
    converted.current = true;
    setTransactionDetails((prev: any) => ({
      ...prev,
      amount: Number(((Number(transaction.amount) || 0) / usdToNgn).toFixed(2)),
    }));
  }, [currency, usdToNgn, transaction]);

  const handleDataChange = (field: string, value: string | number) => {
    if (field === "amount") amountTouched.current = true;
    setTransactionDetails({ ...transactionDetails, [field]: value });
    if (error[field as keyof typeof error]) setError((prev) => ({ ...prev, [field]: "" }));
  };

  const validateForm = () => {
    let isValid = true;
    const newErrors = { amount: "", category: "", date: "", description: "" };
    const amount = parseAmount(transactionDetails.amount.toString());
    if (isNaN(amount) || amount <= 0) { newErrors.amount = tx("auto.enterAValidAmount_a45a"); isValid = false; }
    if (!transactionDetails.description.trim()) { newErrors.description = tx("auto.descriptionIsRequired_b817"); isValid = false; }
    if (!transactionDetails.category) { newErrors.category = tx("auto.categoryIsRequired_eb1a"); isValid = false; }
    setError(newErrors);
    return isValid;
  };

  const handleEditTransaction = async () => {
    if (!validateForm() || !transaction || blockUntilRate()) return;
    const amount = toNaira(parseAmount(transactionDetails.amount.toString())) ?? 0;
    const { description, notes, date, category, paymentMethod, reference } = transactionDetails;
    try {
      // Only the fields the user can change. The transaction keeps its own id,
      // owner and creation time; the date is the one picked on this screen.
      const payload: any = {
        description,
        notes,
        date,
        category,
        paymentMethod,
        reference,
        type: selectedType,
        amount,
        updatedAt: new Date().toISOString(),
      };
      await editTransaction(transaction.id, payload, selectedType);
      handleBack();
    } catch (err) {
      console.log("Error saving transaction:", err);
    }
  };

  const handleDelete = async () => {
    if (!transaction) return;
    try { await deleteTransaction(transaction.id); handleBack(); }
    catch (err) { console.error("Error deleting transaction", err); }
  };

  const handleBack = () => router.replace("/(tabs)/Finance");

  const inputStyle = [Styles.input, { paddingVertical: 0, paddingHorizontal: spacing(16), backgroundColor: inputBg, borderColor: inputBorder, color: inputTextColor }];

  return (
    <>
      <View style={{ flex: 1, paddingTop: top, backgroundColor: bg }}>
        <StatusBar style={isDark ? "light" : "dark"} />

        <View style={[styles.row, { paddingHorizontal: spacing(16), paddingTop: spacing(12), paddingBottom: spacing(8) }]}>
          <View style={styles.header}>
            <HapticTab style={styles.backBtn} onPress={handleBack}>
              <ChevronLeft size={scale(20)} color={isDark ? "rgba(200,200,200,1)" : "rgba(54, 65, 83, 1)"} strokeWidth={1.5} />
            </HapticTab>
            <Text style={[styles.reg24, { color: textColor }]}>{tx("auto.editTransaction_8172")}</Text>
          </View>
          <Pressable onPress={handleDelete}>
            {loading ? <ActivityIndicator size={scale(20)} color="red" /> : <Trash2 size={scale(20)} color="red" strokeWidth={1.5} />}
          </Pressable>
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
              {/* type toggle */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.type_3deb")}</Text>
                <View style={[styles.row, { gap: spacing(12) }]}>
                  {Types.map((type) => {
                    const isSelected = type.value === selectedType;
                    const isIncome = type.value === "income";
                    const Icon = isIncome ? ArrowUpCircle : ArrowDownCircle;
                    const activeColor = isIncome
                      ? { bg: "rgba(0, 201, 80, 0.15)", stroke: "rgba(0, 166, 62, 1)", text: "rgba(0, 166, 62, 1)" }
                      : { bg: isDark ? "rgba(193,0,7,0.2)" : "rgba(255, 226, 226, 1)", stroke: "rgba(231, 0, 11, 1)", text: "rgba(231, 0, 11, 1)" };
                    const colors = isSelected ? activeColor : { bg: "transparent", stroke: inactiveBorder, text: inactiveText };
                    return (
                      <Pressable
                        key={type.value}
                        onPress={() => { setSelectedType(type.value as TransactionType); handleDataChange("type", type.value); }}
                        style={[styles.tranBox, { backgroundColor: colors.bg, borderColor: colors.stroke }]}
                      >
                        <Icon size={scale(20)} color={colors.text} />
                        <Text style={[Styles.reg14, { color: colors.text }]}>{tl(type.label)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* amount */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.amount_52b1")}{symbol})<Text style={styles.red}> *</Text></Text>
                <TextInput
                  value={formatPrice(transactionDetails.amount.toString())}
                  onChangeText={(text) => handleDataChange("amount", text)}
                  placeholder={tx("auto.eG50000_d1af")}
                  placeholderTextColor={placeholderColor}
                  keyboardType="number-pad"
                  style={inputStyle}
                />
                {error.amount ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.amount}</Text> : null}
              </View>

              {/* category (same list for income and expenses, like the web) */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.category_a3c6")}<Text style={styles.red}> *</Text></Text>
                <Pressable style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]} onPress={toggleCategoryModal}>
                  <Text style={[Styles.reg16, { color: transactionDetails.category ? dropdownActiveColor : placeholderColor }]}>
                    {transactionDetails.category ? tl(transactionDetails.category) : tx("auto.selectCategory_a2a5")}
                  </Text>
                  <ChevronDown size={scale(20)} color={chevronColor} />
                </Pressable>
                {error.category ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.category}</Text> : null}
              </View>

              {/* date */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.date_eb9a")}<Text style={styles.red}> *</Text></Text>
                <Pressable
                  style={[Styles.input, { ...styles.gapRow, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={() => setShowPicker(true)}
                >
                  <Calendar size={scale(20)} color={chevronColor} />
                  <Text style={[Styles.reg16, { color: transactionDetails.date ? dropdownActiveColor : "rgba(10,10,10,0.5)" }]}>
                    {transactionDetails.date ? GetDetailedDate(transactionDetails.date) : tx("auto.selectDate_b84a")}
                  </Text>
                </Pressable>
                {showPicker && (
                  <DatePicker
                    modal open={showPicker}
                    date={transactionDetails.date ? new Date(transactionDetails.date) : new Date()}
                    mode="date"
                    onConfirm={(date) => { setShowPicker(false); setTransactionDetails({ ...transactionDetails, date: date.toISOString() }); }}
                    onCancel={() => setShowPicker(false)}
                  />
                )}
              </View>

              {/* description */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.description_55f8")}<Text style={styles.red}> *</Text></Text>
                <TextInput
                  value={transactionDetails.description}
                  onChangeText={(text) => handleDataChange("description", text)}
                  placeholder={tx("auto.addDetailsAboutThisTransaction_e921")}
                  placeholderTextColor={placeholderColor}
                  multiline numberOfLines={20}
                  style={[Styles.input, { height: 90, textAlignVertical: "top", paddingTop: spacing(15), paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.description ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{tl(error.description)}</Text> : null}
              </View>

              {/* payment method */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.payment_b41a")}</Text>
                <Pressable style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]} onPress={() => setPaymentModal(true)}>
                  <Text style={[Styles.reg16, { color: dropdownActiveColor }]}>{tl(paymentLabel(transactionDetails.paymentMethod))}</Text>
                  <ChevronDown size={scale(20)} color={chevronColor} />
                </Pressable>
              </View>

              {/* reference number */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.referenceNumberOptional_3376")}</Text>
                <TextInput
                  value={transactionDetails.reference}
                  onChangeText={(text) => handleDataChange("reference", text)}
                  placeholder={tx("auto.enterReferenceNumber_30d8")}
                  placeholderTextColor={placeholderColor}
                  autoCorrect={false}
                  style={inputStyle}
                />
              </View>

              {/* notes */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.notesOptional_2fd5")}</Text>
                <TextInput
                  value={transactionDetails.notes}
                  onChangeText={(text) => handleDataChange("notes", text)}
                  placeholder={tx("auto.addAnyAdditionalNotes_e8d8")}
                  placeholderTextColor={placeholderColor}
                  multiline
                  style={[Styles.input, { height: 90, textAlignVertical: "top", paddingTop: spacing(15), paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
              </View>

              <View style={styles.button}>
                <PrimaryButton title={tx("auto.editTransaction_8172")} onPress={handleEditTransaction} loading={loading} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {categoryModal && (
        <SelectFilterModal data={CategoryList} visible={categoryModal} handleOption={(o) => handleDataChange("category", o)} selected={transactionDetails.category} onClose={() => setCategoryModal(false)} />
      )}
      {paymentModal && (
        <SelectFilterModal data={PaymentList} visible={paymentModal} handleOption={(o) => handleDataChange("paymentMethod", o)} selected={transactionDetails.paymentMethod} onClose={() => setPaymentModal(false)} />
      )}
    </>
  );
};

export default EditTransactionScreen;

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "flex-start", alignItems: "flex-start", gap: spacing(8) },
  backBtn: { width: 32, aspectRatio: 1, justifyContent: "center", alignItems: "center" },
  reg24: { fontFamily: "regular", fontSize: scaleFontSize(24), lineHeight: 32 },
  content: { flex: 1, paddingHorizontal: 16, gap: spacing(14) },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  red: { color: "rgba(251, 44, 54, 1)" },
  gapRow: { flexDirection: "row", justifyContent: "flex-start", alignItems: "center", gap: spacing(14) },
  tranBox: { flex: 1, height: 80, justifyContent: "center", alignItems: "center", gap: spacing(6), borderWidth: 1.1, borderRadius: 14 },
  button: { flex: 1, justifyContent: "flex-end" },
});
