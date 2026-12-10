import PrimaryButton from "@/src/components/button/PrimaryButton";
import { HapticTab } from "@/src/components/haptic-tab";
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { unitList as allUnits } from "@/src/constants/config";

// Same units as the web
const WEB_UNITS = ["yards", "meters", "pieces", "rolls", "spools", "sets"];
const unitList = allUnits.filter((u) => WEB_UNITS.includes(u.value));
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { getCurrentUserEmail } from "@/src/lib/auth-utils";
import ItemCodeField from "@/src/components/codes/ItemCodeField";
import SupplierFields from "@/src/components/inventory/SupplierFields";
import { useDisplayCurrency } from "@/src/hooks/useDisplayCurrency";
import { useInventoryStore } from "@/src/stores/inventorySlice";
import { cleanSuppliers, initialSuppliers, InventoryItem, InventorySupplier, storedUnitPrice } from "@/src/types/inventory";
import {
  CapitalizeFirstName,
  formatPrice,
  numberInputValue,
  scale,
  toNumberInput,
  scaleFontSize,
  spacing,
} from "@/src/utils/random";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import ImageUploadField from "@/src/components/shared/ImageUploadField";
import { ChevronDown, ChevronLeft } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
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

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";

const EditInventoryScreen = () => {
  const { t: tx } = useTranslation();
  const { id } = useLocalSearchParams();
  const stocks = useInventoryStore((state) => state.stocks);
  const foundInventory = stocks.find((prev) => prev.id === id.toString())!;

  const { symbol, toNaira, blockUntilRate, currency, usdToNgn } = useDisplayCurrency();
  const priceTouched = useRef(false);
  const converted = useRef(false);
  const editInventoryItem = useInventoryStore(
    (state) => state.editInventoryItem,
  );
  const loading = useInventoryStore((state) => state.loading);

  const { isDark } = useTheme();
  const { top } = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : "rgba(54, 65, 83, 1)";
  const labelColor = isDark ? "rgba(160,160,160,1)" : Colors.label;
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "white";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;
  const inputTextColor = isDark ? Colors.text.white : Colors.black;
  const placeholderColor = isDark ? "rgba(100,100,100,1)" : Colors.grayText;
  const dropdownTextColor = isDark ? "rgba(200,200,200,1)" : "rgba(10, 10, 10, 0.5)";
  const chevronColor = isDark ? "rgba(160,160,160,1)" : Colors.grey;

  const [unitModal, setUnitModal] = useState(false);
  const toggleUnitModal = () => setUnitModal((prev) => !prev);

  const [stockData, setStockData] = useState<InventoryItem & { sku: string; subcategory: string }>(() => ({
    ...foundInventory,
    sku: String((foundInventory as any)?.sku || (foundInventory as any)?.code || ""),
    subcategory: String((foundInventory as any)?.subcategory || ""),
    color: foundInventory?.color || "",
    category: (foundInventory?.category || "") as any,
  }));
  const [suppliers, setSuppliers] = useState<InventorySupplier[]>(() => {
    const loaded = initialSuppliers(foundInventory);
    return loaded.length ? loaded : [{ name: "", contact: "" }];
  });

  const [error, setError] = useState({
    name: "",
    sku: "",
    category: "",
    supplier: "",
    quantity: "",
    sellingPricePerUnit: "",
  });

  useEffect(() => {
    if (converted.current || priceTouched.current || currency === "NGN" || !usdToNgn) return;
    converted.current = true;
    const naira = storedUnitPrice(foundInventory);
    setStockData((prev) => (prev ? { ...prev, sellingPricePerUnit: Number((naira / usdToNgn).toFixed(2)) } : prev));
  }, [currency, usdToNgn, foundInventory]);

  const handleDataChange = (
    field: keyof typeof stockData,
    value: string | number,
  ) => {
    if (field === "sellingPricePerUnit") priceTouched.current = true;
    setStockData({ ...stockData, [field]: value });
    if (error[field as keyof typeof error]) {
      setError((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validateForm = () => {
    const newError = {
      name: "",
      sku: "",
      category: "",
      supplier: "",
      quantity: "",
      sellingPricePerUnit: "",
    };

    let isValid = true;

    if (!stockData.name.trim()) {
      newError.name = tx("auto.itemNameIsRequired_e50f");
      isValid = false;
    }

    // SKU and category are required on the web too
    if (!stockData.sku.trim()) {
      newError.sku = tx("auto.skuIsRequired_a0d0");
      isValid = false;
    }

    if (!String(stockData.category || "").trim()) {
      newError.category = tx("auto.categoryIsRequired_eb1a");
      isValid = false;
    }

    if (!suppliers.some((entry) => entry.name.trim())) {
      newError.supplier = tx("auto.atLeastOneSupplierName_71b3");
      isValid = false;
    }

    if (!stockData.quantity || stockData.quantity <= 0) {
      newError.quantity = tx("auto.quantityMustBeGreaterThan_ef16");
      isValid = false;
    }

    if (!stockData.sellingPricePerUnit || stockData.sellingPricePerUnit <= 0) {
      newError.sellingPricePerUnit = tx("auto.sellingPriceMustBeGreater_0816");
      isValid = false;
    }

    setError(newError);
    return isValid;
  };

  const handledEditStock = async () => {
    const isValid = validateForm();
    console.log("editing", isValid);

    if (!isValid || blockUntilRate()) return;

    try {
      const unitPrice = toNaira(stockData.sellingPricePerUnit ?? 0) ?? 0;
      const savedSuppliers = cleanSuppliers(suppliers);
      const firstSupplier = savedSuppliers.find((entry) => entry.name)?.name || "";
      // Status comes from quantity and re-order point, like the web
      const qty = Number(stockData.quantity) || 0;
      const reorder = Number(stockData.reorderPoint) || 0;
      const status = qty <= 0 ? "out-of-stock" : qty <= reorder ? "low-stock" : "in-stock";
      const payload: InventoryItem = {
        ...stockData,
        name: stockData.name.trim(),
        sku: stockData.sku.trim(),
        barcode: (stockData.barcode ?? "").trim(),
        category: String(stockData.category).trim() as any,
        subcategory: stockData.subcategory.trim(),
        color: stockData.color.trim(),
        description: stockData.description.trim(),
        status,
        sellingPricePerUnit: unitPrice,
        price: unitPrice,
        suppliers: savedSuppliers,
        supplierName: firstSupplier,
        supplier: firstSupplier,
        totalValue: stockData.quantity * unitPrice,
        tailorId: getCurrentUserEmail(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Not saved (e.g. the code is already used): stay here so nothing typed is lost
      if (!(await editInventoryItem(stockData.id, payload))) return;
      handleBack();
    } catch (error) {
      console.log("Error editing inventory item:", error);
    }
  };

  const handleBack = () => {
    router.replace("/(tabs)/Inventory");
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
          <Text style={[styles.reg24, { color: textColor }]}>{tx("auto.editInventoryItem_f3e5")}</Text>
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
                uri={stockData?.imageUrl}
                onChange={(uri) => handleDataChange("imageUrl", uri)}
                label={tx("auto.itemImageOptional_c259")}
              />
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.name_709a")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={stockData.name}
                  onChangeText={(text) => handleDataChange("name", text)}
                  placeholder={tx("auto.eGAnkaraPrintFabric_9d4c")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  keyboardType="default"
                  autoCorrect={false}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.name ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.name}</Text> : null}
              </View>

              {/* SKU */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.skuStockKeepingUnit_48d7")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={stockData.sku}
                  onChangeText={(text) => handleDataChange("sku", text)}
                  placeholder={tx("auto.eGAnk001_adff")}
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.sku ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.sku}</Text> : null}
              </View>

              <ItemCodeField value={stockData.barcode ?? ""} onChange={(code) => handleDataChange("barcode", code)} />

              {/* Category (typed, like the web) */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>
                  {tx("auto.category_a3c6")}<Text style={styles.red}> *</Text>
                </Text>
                <TextInput
                  value={String(stockData.category || "")}
                  onChangeText={(text) => handleDataChange("category", text)}
                  placeholder={tx("auto.eGFabricNotionsThreads_fb35")}
                  placeholderTextColor={placeholderColor}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
                {error.category ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.category}</Text> : null}
              </View>

              {/* Subcategory (optional) */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.subcategoryOptional_fda4")}</Text>
                <TextInput
                  value={stockData.subcategory}
                  onChangeText={(text) => handleDataChange("subcategory", text)}
                  placeholder={tx("auto.eGCottonSilkPolyester_fd14")}
                  placeholderTextColor={placeholderColor}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
              </View>

              <SupplierFields
                suppliers={suppliers}
                onChange={(next) => {
                  setSuppliers(next);
                  if (error.supplier) setError((prev) => ({ ...prev, supplier: "" }));
                }}
                error={error.supplier}
              />

              <View style={Styles.inputContainer}>
                <View style={[styles.row, { gap: spacing(20) }]}>
                  <View style={[Styles.inputContainer, { flex: 1 }]}>
                    <Text style={[Styles.label, { color: labelColor }]}>
                      {tx("auto.quantity_44f6")}<Text style={styles.red}> *</Text>
                    </Text>
                    <TextInput
                      value={numberInputValue(stockData.quantity)}
                      onChangeText={(text) => handleDataChange("quantity", toNumberInput(text))}
                      placeholder={tx("auto.quantity_44f6")}
                      placeholderTextColor={placeholderColor}
                      returnKeyType="next"
                      keyboardType="number-pad"
                      autoCorrect={false}
                      style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                    />
                  </View>
                  <View style={[Styles.inputContainer, { flex: 1 }]}>
                    <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.unit_f6b9")}</Text>
                    <Pressable
                      style={[Styles.input, { ...styles.row, paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder }]}
                      onPress={toggleUnitModal}
                    >
                      <Text style={[Styles.reg16, { color: dropdownTextColor }]}>{CapitalizeFirstName(stockData.unit)}</Text>
                      <ChevronDown size={scale(20)} color={chevronColor} />
                    </Pressable>
                  </View>
                </View>
                {error.quantity ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.quantity}</Text> : null}
              </View>

              <View style={Styles.inputContainer}>
                <View style={[styles.row, { gap: spacing(20) }]}>
                  <View style={[Styles.inputContainer, { flex: 1 }]}>
                    <Text style={[Styles.label, { color: labelColor }]}>
                      {tx("auto.pricePerUnit_6893")}{symbol})<Text style={styles.red}> *</Text>
                    </Text>
                    <TextInput
                      value={formatPrice(numberInputValue(stockData.sellingPricePerUnit))}
                      onChangeText={(text) => handleDataChange("sellingPricePerUnit", toNumberInput(text))}
                      placeholder={tx("auto.pricePerUnit_be76")}
                      placeholderTextColor={placeholderColor}
                      returnKeyType="next"
                      keyboardType="number-pad"
                      autoCorrect={false}
                      style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                    />
                  </View>
                  <View style={[Styles.inputContainer, { flex: 1 }]}>
                    <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.minStockAlert_5cae")}</Text>
                    <TextInput
                      value={numberInputValue(stockData.minStockLevel)}
                      onChangeText={(text) => handleDataChange("minStockLevel", toNumberInput(text))}
                      placeholder={tx("auto.minimumStockLevel_7883")}
                      placeholderTextColor={placeholderColor}
                      returnKeyType="next"
                      keyboardType="number-pad"
                      autoCorrect={false}
                      style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                    />
                  </View>
                </View>
                {error.sellingPricePerUnit ? <Text style={{ ...Styles.reg12, color: "red", marginTop: 4 }}>{error.sellingPricePerUnit}</Text> : null}
              </View>

              {/* Color (optional) */}
              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.colorOptional_a3d7")}</Text>
                <TextInput
                  value={stockData.color}
                  onChangeText={(text) => handleDataChange("color", text)}
                  placeholder={tx("auto.eGRedBlueMulti_e91d")}
                  placeholderTextColor={placeholderColor}
                  style={[Styles.input, { paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
              </View>

              <View style={Styles.inputContainer}>
                <Text style={[Styles.label, { color: labelColor }]}>{tx("auto.description_55f8")}</Text>
                <TextInput
                  value={stockData.description}
                  onChangeText={(text) => handleDataChange("description", text)}
                  placeholder={tx("auto.addNotesAboutThisItem_e26b")}
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  autoCorrect={false}
                  multiline
                  numberOfLines={20}
                  style={[Styles.input, { height: 100, textAlignVertical: "top", paddingTop: spacing(15), paddingVertical: 0, backgroundColor: inputBg, borderColor: inputBorder, paddingHorizontal: spacing(16), color: inputTextColor }]}
                />
              </View>

              <View style={styles.button}>
                <PrimaryButton title={tx("auto.editItem_6ab4")} onPress={handledEditStock} loading={loading} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
      {unitModal && (
        <SelectFilterModal
          data={unitList}
          visible={unitModal}
          handleOption={(option) => handleDataChange("unit", option)}
          selected={stockData.unit}
          onClose={() => setUnitModal(false)}
        />
      )}
    </>
  );
};

export default EditInventoryScreen;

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
    color: "rgba(54, 65, 83, 1)",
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
  red: {
    color: "rgba(251, 44, 54, 1)",
  },
  button: {
    flex: 1,
    justifyContent: "flex-end",
  },
});
