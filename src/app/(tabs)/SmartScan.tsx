/**
 * Smart Scan: scan an item's QR code or barcode to see its price and stock, record a sale,
 * or start an invoice with it. Same as the web app's Smart Scan page.
 */
import CodeScanner from "@/src/components/codes/CodeScanner";
import Stepper from "@/src/components/codes/Stepper";
import { Btn, useCodeColors } from "@/src/components/codes/ui";
import { HapticTab } from "@/src/components/haptic-tab";
import { PhotoPlaceholder } from "@/src/components/shared/ImageUploadField";
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import MoneyAmount from "@/src/components/shared/MoneyAmount";
import { Colors } from "@/src/constants/theme";
import { tl } from "@/src/i18n";
import { sameCode } from "@/src/lib/itemCodes";
import { useInventoryStore } from "@/src/stores/inventorySlice";
import { useUserStore } from "@/src/stores/userSlice";
import { storedUnitPrice } from "@/src/types/inventory";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Check, FileText, Link2, Menu, Package, Plus, ScanLine, ShoppingBag } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Note = { text: string; bad?: boolean };

export default function SmartScanScreen() {
  useTranslation(); // re-render when the language changes
  const c = useCodeColors();
  const { top, bottom } = useSafeAreaInsets();
  const navigation = useNavigation();
  const user = useUserStore((s) => s.user);
  const stocks = useInventoryStore((s) => s.stocks);
  const fetchStocks = useInventoryStore((s) => s.getInventoryByTailor);
  const changeStock = useInventoryStore((s) => s.changeStock);
  const patchItem = useInventoryStore((s) => s.patchItem);

  const [focused, setFocused] = useState(false);
  const [code, setCode] = useState("");
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const working = useRef(false); // a second tap before the screen updates must not sell twice
  const [note, setNote] = useState<Note | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [linking, setLinking] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true); // the camera is only on while this screen is in front
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    if (user) fetchStocks("");
  }, [user, fetchStocks]);

  // Always read from the live stock list, so sales and new items show at once
  const itemFor = (value: string) => stocks.find((s) => sameCode(s.barcode, value));
  const found = code ? itemFor(code) : undefined;
  const inStock = Math.max(0, Number(found?.quantity) || 0);
  const sellQty = Math.min(qty, Math.max(1, inStock));
  const unit = found?.unit ? tl(found.unit) : "";

  const onCode = (value: string) => {
    setCode(value);
    setQty(1);
    setNote(null);
    setHistory((h) => [value, ...h.filter((x) => !sameCode(x, value))].slice(0, 8));
    // it may have been added on another phone or on the web
    if (!itemFor(value)) fetchStocks("");
  };

  const work = async (job: () => Promise<string>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setNote(null);
    try {
      setNote({ text: await job() });
    } catch (e: any) {
      setNote({ text: e?.message || tl("Could not save"), bad: true });
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const recordSale = () =>
    work(async () => {
      const saved = await changeStock(found!.id, -sellQty);
      setQty(1);
      return `${tl("Sale recorded")}: ${sellQty} ${tl("sold")}. ${saved.quantity} ${unit} ${tl("left")}.`;
    });

  const addOne = () =>
    work(async () => {
      await changeStock(found!.id, 1);
      return tl("Stock increased by 1.");
    });

  const createInvoice = () =>
    router.push({ pathname: "/protected/form/create-invoice", params: { prefillItemId: found!.id, prefillQty: String(sellQty) } });

  const linkTo = (id: string) => {
    const item = stocks.find((s) => s.id === id);
    if (!item) return;
    const save = () =>
      work(async () => {
        await patchItem(id, { barcode: code });
        return `${tl("Code linked to")} ${item.name}.`;
      });
    if (!item.barcode) return save();
    Alert.alert(tl("Replace this item's code?"), `${item.name}: ${item.barcode} → ${code}\n${tl("Labels you already printed with the old code will stop working.")}`, [
      { text: tl("Cancel"), style: "cancel" },
      { text: tl("Replace"), style: "destructive", onPress: save },
    ]);
  };

  const status = inStock <= 0 ? "Out of Stock" : inStock <= (Number(found?.reorderPoint ?? found?.minStockLevel) || 0) ? "Low Stock" : "In Stock";
  const statusColor = status === "In Stock" ? "#15803D" : status === "Low Stock" ? "#A65F00" : "#C10007";
  const statusBg = status === "In Stock" ? "#DCFCE7" : status === "Low Stock" ? "#FEF9C2" : "#FFE2E2";
  const card = [styles.card, { backgroundColor: c.card, borderColor: c.border }];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: top }}>
      <StatusBar style={c.isDark ? "light" : "dark"} />
      <View style={styles.header}>
        <HapticTab hitSlop={20} onPress={() => (navigation as any).toggleDrawer()}>
          <Menu size={scale(24)} color={c.text} />
        </HapticTab>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: c.text }]}>{tl("Smart Scan")}</Text>
          <Text style={[styles.small, { color: c.sub }]}>{tl("Scan a tag to see the price, sell it or make an invoice")}</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: spacing(16), paddingBottom: bottom + 100 }}
        >
          <CodeScanner onCode={onCode} active={focused} />

          {!code ? (
            <View style={[card, { alignItems: "center", paddingVertical: 28 }]}>
              <ScanLine size={32} color={c.sub} />
              <Text style={[styles.text, { color: c.sub, textAlign: "center" }]}>{tl("The item you scan shows here.")}</Text>
            </View>
          ) : found ? (
            <View style={card}>
              {found.imageUrl ? <PhotoPlaceholder uri={found.imageUrl} height={140} /> : null}
              <View style={styles.row}>
                <Text style={[styles.name, { color: c.text, flex: 1 }]}>{found.name}</Text>
                <View style={[styles.badge, { backgroundColor: statusBg }]}>
                  <Text style={[styles.small, { color: statusColor }]}>{tl(status)}</Text>
                </View>
              </View>
              <View style={styles.row}>
                <View>
                  <Text style={[styles.small, { color: c.sub }]}>{tl("Price")}</Text>
                  <MoneyAmount amount={storedUnitPrice(found)} color={Colors.primary} primarySize={scaleFontSize(20)} />
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.small, { color: c.sub }]}>{tl("In stock")}</Text>
                  <Text style={[styles.name, { color: c.text }]}>{inStock} {unit}</Text>
                </View>
              </View>
              <Text style={[styles.small, { color: c.sub }]}>
                {tl("Code")}: {found.barcode}{found.sku ? `   SKU: ${found.sku}` : ""}
              </Text>

              <View style={[styles.sell, { backgroundColor: c.tint }]}>
                <Text style={[styles.sellTitle, { color: c.text }]}>{tl("Sell this item")}</Text>
                {inStock > 0 ? (
                  <>
                    <View style={styles.row}>
                      <Stepper value={sellQty} min={1} max={inStock} onChange={setQty} />
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={[styles.small, { color: c.sub }]}>{tl("Total")}</Text>
                        <MoneyAmount amount={storedUnitPrice(found) * sellQty} color={c.text} primarySize={scaleFontSize(18)} align="end" />
                      </View>
                    </View>
                    <Btn kind="primary" icon={ShoppingBag} title="Record sale" loading={busy} onPress={recordSale} />
                    <Btn icon={FileText} title="Create invoice" disabled={busy} onPress={createInvoice} />
                    <Text style={[styles.small, { color: c.sub }]}>
                      {tl("Record sale takes it off stock now. Create invoice makes a bill for the customer and takes it off stock when you save the invoice.")}
                    </Text>
                  </>
                ) : (
                  <Text style={[styles.text, { color: "#C10007" }]}>{tl("This item is out of stock.")}</Text>
                )}
              </View>

              <View style={styles.row}>
                <Btn style={styles.flex} icon={Plus} title="Add 1 to stock" disabled={busy} onPress={addOne} />
                <Btn style={styles.flex} icon={Package} title="Open Inventory" onPress={() => router.push("/(tabs)/Inventory")} />
              </View>
            </View>
          ) : (
            <View style={card}>
              <Text style={[styles.name, { color: c.text }]}>{tl("No item has this code yet")}</Text>
              <Text style={[styles.text, { color: c.sub }]}>{tl("Code")}: {code}</Text>
              <Btn
                kind="primary"
                icon={Plus}
                title="Add new item with this code"
                onPress={() => router.push({ pathname: "/protected/form/create-stock", params: { barcode: code } })}
              />
              <Btn icon={Link2} title="Link to an item you have" loading={busy} disabled={!stocks.length} onPress={() => setLinking(true)} />
            </View>
          )}

          {note && (
            <View style={[styles.note, { backgroundColor: note.bad ? "#FFE2E2" : "#DCFCE7" }]}>
              {!note.bad && <Check size={16} color="#15803D" />}
              <Text style={[styles.text, { color: note.bad ? "#C10007" : "#15803D", flex: 1 }]}>{note.text}</Text>
            </View>
          )}

          {history.length > 0 && (
            <View style={card}>
              <Text style={[styles.sellTitle, { color: c.text }]}>{tl("Recent scans")}</Text>
              {history.map((h) => (
                <Pressable key={h} style={[styles.row, { paddingVertical: 6 }]} onPress={() => onCode(h)}>
                  <Text numberOfLines={1} style={[styles.text, { color: c.text, flex: 1 }]}>{itemFor(h)?.name ?? tl("Not found")}</Text>
                  <Text numberOfLines={1} style={[styles.small, { color: c.sub, maxWidth: "50%" }]}>{h}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {linking && (
        <SelectFilterModal
          visible
          searchable
          searchPlaceholder={tl("Search")}
          data={[...stocks]
            .sort((a, b) => String(a.name).localeCompare(String(b.name)))
            .map((s) => ({ value: s.id, label: s.barcode ? `${s.name} (${s.barcode})` : s.name }))}
          selected=""
          handleOption={linkTo}
          onClose={() => setLinking(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 10 },
  title: { fontFamily: "semibold", fontSize: scaleFontSize(20) },
  name: { fontFamily: "semibold", fontSize: scaleFontSize(17) },
  text: { fontFamily: "regular", fontSize: scaleFontSize(14) },
  small: { fontFamily: "regular", fontSize: scaleFontSize(12) },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  flex: { flex: 1, paddingHorizontal: 8 },
  badge: { borderRadius: 100, paddingHorizontal: 12, paddingVertical: 3 },
  sell: { borderRadius: 14, padding: 14, gap: 12 },
  sellTitle: { fontFamily: "semibold", fontSize: scaleFontSize(15) },
  note: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, padding: 12 },
});
