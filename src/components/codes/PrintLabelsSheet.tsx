/**
 * Print labels popup: choose the printer, what goes on the label and how many of each, then
 * print, or download everything as one PDF or one picture. Same choices as the web app.
 */
import { Colors } from "@/src/constants/theme";
import { useDisplayCurrency } from "@/src/hooks/useDisplayCurrency";
import { tl } from "@/src/i18n";
import { barcodeOk, CodeType, LABEL_LAYOUTS, LabelLayoutId, LabelOptions, labelsPicture, labelSvg, normalizeCode } from "@/src/lib/itemCodes";
import { loadLabelLogo } from "@/src/lib/labelLogo";
import { downloadLabelsPdf, printLabels, sharePicture } from "@/src/lib/labelOutput";
import { useInventoryStore } from "@/src/stores/inventorySlice";
import { useUserStore } from "@/src/stores/userSlice";
import { InventoryItem, storedUnitPrice } from "@/src/types/inventory";
import { formatForeign, formatMoney } from "@/src/utils/exchangeRate";
import { scaleFontSize, spacing } from "@/src/utils/random";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FileText, Image as ImageIcon, Printer, Sparkles, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import LabelPicture, { Picture } from "./LabelPicture";
import Stepper from "./Stepper";
import { Btn, Choices, useCodeColors } from "./ui";

const PREFS_KEY = "ft_label_print_prefs";
const MAX_COPIES = 200;

type PrinterKind = "normal" | "label" | "app";
type Prefs = {
  printer: PrinterKind;
  a4: LabelLayoutId;
  roll: LabelLayoutId;
  type: CodeType;
  showLogo: boolean;
  showName: boolean;
  showPrice: boolean;
  showCode: boolean;
  showSku: boolean;
};
const DEFAULTS: Prefs = { printer: "normal", a4: "a4_24", roll: "roll_50x25", type: "qr", showLogo: true, showName: true, showPrice: true, showCode: true, showSku: false };
const SHOW: { key: "showLogo" | "showName" | "showPrice" | "showCode" | "showSku"; label: string }[] = [
  { key: "showLogo", label: "Brand logo" },
  { key: "showName", label: "Item name" },
  { key: "showPrice", label: "Price" },
  { key: "showCode", label: "Code" },
  { key: "showSku", label: "SKU" },
];
const PRINTER_NOTE: Record<PrinterKind, string> = {
  normal: "Use sticker paper in a normal printer. In the print screen choose A4 and 100% size.",
  label: "For label printers your phone can print to. Choose the size of your label roll.",
  app: "For Bluetooth printers with their own app (Niimbot, Xprinter). Download the labels, then open them in that app.",
};

/** Open with the ids of the items to print; null keeps it closed. */
export default function PrintLabelsSheet({ ids, onClose }: { ids: string[] | null; onClose: () => void }) {
  return (
    <Modal visible={!!ids?.length} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {ids?.length ? <Sheet ids={ids} onClose={onClose} /> : null}
    </Modal>
  );
}

function Sheet({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  useTranslation();
  const c = useCodeColors();
  const { bottom } = useSafeAreaInsets();
  const { isForeign, currency, ngnPerUnit } = useDisplayCurrency();
  const stocks = useInventoryStore((s) => s.stocks);
  const makeCode = useInventoryStore((s) => s.makeItemCode);

  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [everyCount, setEveryCount] = useState(1);
  const [busy, setBusy] = useState<"" | "print" | "pdf" | "image" | "codes">("");
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => raw && setPrefs((p) => ({ ...p, ...JSON.parse(raw) })))
      .catch(() => {});
  }, []);

  // the brand logo, made ready to draw; "loading" holds the buttons so no label goes out without it
  const logoUrl = String(useUserStore((s) => s.brandSetting?.logoUrl) ?? "").trim();
  const [logo, setLogo] = useState<{ url: string; data: string | null } | null>(null);
  useEffect(() => {
    if (!logoUrl) return;
    let alive = true;
    const done = (data: string | null) => alive && setLogo((was) => (was?.url === logoUrl ? was : { url: logoUrl, data }));
    const giveUp = setTimeout(() => done(null), 10000);
    loadLabelLogo(logoUrl)
      .then(done)
      .catch((e) => {
        console.warn("Label logo failed:", e?.message ?? e);
        done(null);
      });
    return () => {
      alive = false;
      clearTimeout(giveUp);
    };
  }, [logoUrl]);
  const logoNow = logo?.url === logoUrl ? logo : null;
  const logoLoading = prefs.showLogo && !!logoUrl && !logoNow;
  const logoNote = !prefs.showLogo
    ? ""
    : !logoUrl
      ? "Add your logo in Brand details to show it on labels."
      : logoNow && !logoNow.data
        ? "Your logo could not be loaded. Labels will print without it."
        : "";

  const change = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const items = ids.map((id) => stocks.find((s) => s.id === id)).filter((i): i is InventoryItem => !!i);
  const ready = items.filter((i) => normalizeCode(i.barcode));
  const missing = items.filter((i) => !normalizeCode(i.barcode));
  const noBarcode = prefs.type === "barcode" ? ready.filter((i) => !barcodeOk(i.barcode)).length : 0;
  const countOf = (id: string) => counts[id] ?? 1;
  const entries = ready.map((item) => ({ item, copies: countOf(item.id) }));
  const total = entries.reduce((s, e) => s + e.copies, 0);
  const layout = prefs.printer === "normal" ? prefs.a4 : prefs.roll;

  const options: LabelOptions = {
    layout,
    type: prefs.type,
    logo: prefs.showLogo ? logoNow?.data : null,
    showName: prefs.showName,
    showPrice: prefs.showPrice,
    showCode: prefs.showCode,
    showSku: prefs.showSku,
    priceText: (item) => {
      const naira = storedUnitPrice(item);
      return isForeign && ngnPerUnit ? formatForeign(naira, ngnPerUnit, currency) : formatMoney(naira, "NGN");
    },
  };

  let preview: string | null = null;
  try {
    preview = ready[0] ? labelSvg(ready[0], options) : null;
  } catch {
    preview = null; // code too long to draw
  }
  const L = LABEL_LAYOUTS[layout];

  const run = async (what: "print" | "pdf", job: () => Promise<void>) => {
    if (busy) return;
    setBusy(what);
    setNotice(null);
    try {
      await job();
    } catch (e: any) {
      console.warn("Labels failed:", e?.message ?? e);
      setNotice({ text: tl("Could not make the labels. Please try again."), bad: true });
    } finally {
      setBusy("");
    }
  };

  const downloadImage = () => {
    if (busy) return;
    setNotice(null);
    try {
      const made = labelsPicture(entries, options);
      setBusy("image");
      setPicture(made); // <LabelPicture> below turns it into a PNG
    } catch {
      setNotice({ text: tl("Could not make the labels. Please try again."), bad: true });
    }
  };

  const onPicture = async (dataUrl: string | null) => {
    setPicture(null);
    try {
      if (!dataUrl || dataUrl.length < 100) throw new Error("empty picture");
      await sharePicture(dataUrl);
    } catch (e: any) {
      console.warn("Label picture failed:", e?.message ?? e);
      setNotice({ text: tl("Could not make the picture. Try PDF instead."), bad: true });
    } finally {
      setBusy("");
    }
  };

  const makeCodes = async (list: InventoryItem[]) => {
    if (busy) return;
    setBusy("codes");
    setNotice(null);
    let made = 0;
    let problem = "";
    for (const item of list) {
      try {
        await makeCode(item.id);
        made++;
      } catch (e: any) {
        problem = e?.message || tl("Could not save the code");
      }
    }
    setBusy("");
    if (problem) setNotice({ text: `${made}/${list.length} ${tl("codes made")}. ${problem}`, bad: true });
    else setNotice({ text: tl(made === 1 ? "Code made and saved." : "Codes made and saved.") });
  };

  return (
    <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pressable style={styles.shade} onPress={onClose} accessibilityLabel={tl("Close")} />
      <View style={[styles.sheet, { backgroundColor: c.sheet }]}>
        <View style={[styles.head, { borderColor: c.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: c.text }]}>{tl("Print labels")}</Text>
            <Text numberOfLines={1} style={[styles.small, { color: c.sub }]}>
              {items.length === 1 ? items[0].name : `${items.length} ${tl("items")}`}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={tl("Close")}>
            <X size={24} color={c.text} />
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          {missing.length > 0 && (
            <View style={[styles.box, { backgroundColor: c.isDark ? "rgba(217,119,6,0.15)" : "#FFFBEB", borderColor: "#F59E0B" }]}>
              <Text style={[styles.text, { color: c.text }]}>
                {items.length === 1
                  ? tl("This item has no code yet.")
                  : `${missing.length} ${tl("of these items have no code and will not be printed.")}`}
              </Text>
              <Btn kind="primary" icon={Sparkles} title={missing.length === 1 ? "Make a code" : "Make codes for them"} loading={busy === "codes"} disabled={!!busy} onPress={() => makeCodes(missing)} />
            </View>
          )}

          {preview && (
            <View style={[styles.previewBox, { backgroundColor: c.card }]}>
              <View style={styles.preview}>
                <SvgXml key={`${layout}-${prefs.type}-${!!options.logo}`} xml={preview} width={230} height={(230 * L.h) / L.w} />
              </View>
              <Text style={[styles.small, { color: c.sub }]}>{tl("Preview")}</Text>
            </View>
          )}

          <Group title="Printer">
            <Choices
              value={prefs.printer}
              onChange={(printer) => change({ printer })}
              options={[
                { value: "normal", label: "Normal printer (A4)" },
                { value: "label", label: "Label printer" },
                { value: "app", label: "Label printer app" },
              ]}
            />
            {prefs.printer === "normal" ? (
              <Choices value={prefs.a4} onChange={(a4) => change({ a4 })} options={(["a4_24", "a4_40"] as const).map((id) => ({ value: id as LabelLayoutId, label: LABEL_LAYOUTS[id].name }))} />
            ) : (
              <Choices value={prefs.roll} onChange={(roll) => change({ roll })} options={(["roll_50x25", "roll_40x30"] as const).map((id) => ({ value: id as LabelLayoutId, label: LABEL_LAYOUTS[id].name }))} />
            )}
          </Group>

          <Group title="Code type">
            <Choices
              value={prefs.type}
              onChange={(type) => change({ type })}
              options={[
                { value: "qr", label: "QR code" },
                { value: "barcode", label: "Barcode" },
              ]}
            />
            {noBarcode > 0 && <Text style={[styles.small, { color: c.sub }]}>{tl("Some codes have special letters, so they print as a QR code.")}</Text>}
          </Group>

          <Group title="Show on the label">
            {SHOW.map((s) => (
              <View key={s.key} style={styles.row}>
                <Text style={[styles.text, { color: c.text }]}>{tl(s.label)}</Text>
                <Switch
                  value={prefs[s.key]}
                  onValueChange={(v) => change({ [s.key]: v })}
                  trackColor={{ true: Colors.primary, false: c.isDark ? "#444" : "#D1D5DB" }}
                  thumbColor="white"
                />
              </View>
            ))}
            {!!logoNote && <Text style={[styles.small, { color: c.sub }]}>{tl(logoNote)}</Text>}
          </Group>

          {ready.length > 0 && (
            <Group title="Number of labels">
              {ready.length > 1 && (
                <View style={[styles.box, { backgroundColor: c.card, borderColor: c.border }]}>
                  <View style={styles.row}>
                    <Text style={[styles.text, { color: c.text, flex: 1 }]}>{tl("Labels for every item")}</Text>
                    <Stepper value={everyCount} min={1} max={MAX_COPIES} onChange={setEveryCount} />
                  </View>
                  <Btn title="Apply to all" onPress={() => setCounts(Object.fromEntries(ready.map((i) => [i.id, everyCount])))} />
                </View>
              )}
              {ready.map((i) => (
                <View key={i.id} style={styles.row}>
                  <Text numberOfLines={1} style={[styles.text, { color: c.text, flex: 1 }]}>{i.name}</Text>
                  <Stepper value={countOf(i.id)} min={1} max={MAX_COPIES} onChange={(n) => setCounts((p) => ({ ...p, [i.id]: n }))} />
                </View>
              ))}
            </Group>
          )}

          <View style={[styles.box, { backgroundColor: c.tint, borderColor: "transparent" }]}>
            <Text style={[styles.small, { color: c.text }]}>{tl(PRINTER_NOTE[prefs.printer])}</Text>
          </View>
        </ScrollView>

        <View style={[styles.foot, { borderColor: c.border, paddingBottom: bottom + 12 }]}>
          {notice && <Text style={[styles.small, { color: notice.bad ? "#DC2626" : Colors.primary, textAlign: "center" }]}>{notice.text}</Text>}
          <Text style={[styles.small, { color: c.sub, textAlign: "center" }]}>
            {total} {tl(total === 1 ? "label" : "labels")}
          </Text>
          <View style={styles.footRow}>
            <Btn style={styles.flex} icon={FileText} title="PDF" loading={busy === "pdf"} disabled={!total || !!busy || logoLoading} onPress={() => run("pdf", () => downloadLabelsPdf(entries, options))} />
            <Btn style={styles.flex} icon={ImageIcon} title="Image" loading={busy === "image"} disabled={!total || !!busy || logoLoading} onPress={downloadImage} />
            {prefs.printer !== "app" && (
              <Btn style={styles.flex} kind="primary" icon={Printer} title="Print" loading={busy === "print"} disabled={!total || !!busy || logoLoading} onPress={() => run("print", () => printLabels(entries, options))} />
            )}
          </View>
        </View>
        {picture && <LabelPicture picture={picture} onDone={onPicture} />}
      </View>
    </KeyboardAvoidingView>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const c = useCodeColors();
  return (
    <View style={{ gap: spacing(10) }}>
      <Text style={[styles.group, { color: c.text }]}>{tl(title)}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  shade: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { maxHeight: "90%", borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", gap: 12, padding: 18, borderBottomWidth: 1 },
  title: { fontFamily: "semibold", fontSize: scaleFontSize(18) },
  body: { padding: 18, gap: 22 },
  box: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 12 },
  previewBox: { borderRadius: 14, padding: 16, gap: 8, alignItems: "center" },
  preview: { backgroundColor: "white", borderWidth: 1, borderColor: "#D1D5DB", borderStyle: "dashed" },
  group: { fontFamily: "semibold", fontSize: scaleFontSize(15) },
  text: { fontFamily: "regular", fontSize: scaleFontSize(14) },
  small: { fontFamily: "regular", fontSize: scaleFontSize(12) },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  foot: { borderTopWidth: 1, paddingTop: 12, paddingHorizontal: 16, gap: 8 },
  footRow: { flexDirection: "row", gap: 8 },
  flex: { flex: 1, paddingHorizontal: 6 },
});
