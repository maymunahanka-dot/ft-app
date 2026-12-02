/**
 * Bulk import from CSV / Excel (mobile): choose file → match columns → check → import.
 * Same rules as the website; records are saved through the same backend routes as the
 * "Add" forms. Route: /protected/import/clients | inventory | orders | invoices
 */
import PrimaryButton from "@/src/components/button/PrimaryButton";
import { HapticTab } from "@/src/components/haptic-tab";
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { useDisplayCurrency } from "@/src/hooks/useDisplayCurrency";
import { IMPORT_TYPES, ImportRecord, autoMap, buildRecords, toCsv } from "@/src/lib/import/importTypes";
import { base64ToBytes, readSheetBytes, Sheet, tableFromRows } from "@/src/lib/import/readSheet";
import { useClientStore } from "@/src/stores/clientSlice";
import { useInventoryStore } from "@/src/stores/inventorySlice";
import { useInvoiceStore } from "@/src/stores/invoiceSlice";
import { useOrderStore } from "@/src/stores/orderSlice";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { StatusBar } from "expo-status-bar";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, Download, FileSpreadsheet, Upload } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Step = "file" | "map" | "review" | "importing" | "done";
type Result = { rec: ImportRecord; ok: boolean; error?: string };

const CONCURRENCY = 4;
const SAVED_KEY = (t: string) => `ft_import_mapping_${t}`;
const BACK: Record<string, string> = {
  clients: "/(tabs)/Clients",
  inventory: "/(tabs)/Inventory",
  orders: "/(tabs)/Orders",
  invoices: "/(tabs)/Invoices",
};

/** Saves a CSV and opens the share sheet (Save to Files, WhatsApp, Mail…) */
const shareCsv = async (name: string, text: string) => {
  const content = "\uFEFF" + text;
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    return;
  }
  const uri = `${FileSystem.cacheDirectory}${name}`;
  await FileSystem.writeAsStringAsync(uri, content, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(uri, { mimeType: "text/csv", dialogTitle: name, UTI: "public.comma-separated-values-text" });
};

const ImportScreen = () => {
  const { type: typeParam } = useLocalSearchParams<{ type: string }>();
  const typeKey = (String(typeParam || "clients") as keyof typeof IMPORT_TYPES) in IMPORT_TYPES ? (String(typeParam) as keyof typeof IMPORT_TYPES) : "clients";
  const type = IMPORT_TYPES[typeKey];
  const { isDark } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { toNaira } = useDisplayCurrency();

  // What's already in FashionTally (to spot duplicates), and how to reload it afterwards
  const clients = useClientStore((s) => s.clients);
  const stocks = useInventoryStore((s) => s.stocks);
  const orders = useOrderStore((s) => s.orders);
  const invoices = useInvoiceStore((s) => s.invoices);
  const existing: any[] = { clients, inventory: stocks, orders, invoices }[typeKey];
  useEffect(() => {
    useClientStore.getState().getClientsByTailor("").catch(() => {});
    if (typeKey === "inventory") useInventoryStore.getState().getInventoryByTailor("").catch(() => {});
    if (typeKey === "orders") useOrderStore.getState().getOrdersByTailor("").catch(() => {});
    if (typeKey === "invoices") useInvoiceStore.getState().getInvoicesByTailor("").catch(() => {});
  }, [typeKey]);

  const bg = isDark ? "#0f0f0f" : "white";
  const text = isDark ? Colors.text.white : Colors.text.black;
  const sub = isDark ? "rgba(160,160,160,1)" : "#6A7282";
  const card = isDark ? "rgba(255,255,255,0.05)" : "#F8FAFC";
  const border = isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder;

  const [step, setStep] = useState<Step>("file");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [mapping, setMapping] = useState<Record<string, number | null>>({});
  const [pickField, setPickField] = useState<string | null>(null);
  const [pickSheet, setPickSheet] = useState(false);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "add">("skip");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<Result[]>([]);
  const [frozen, setFrozen] = useState<ImportRecord[] | null>(null);
  const reloaded = useRef(false);

  const table = useMemo(() => tableFromRows(sheets[sheetIndex]?.rows || []), [sheets, sheetIndex]);

  const savedMapping = async () => {
    try {
      return JSON.parse((await AsyncStorage.getItem(SAVED_KEY(typeKey))) || "{}");
    } catch {
      return {};
    }
  };

  const chooseFile = async () => {
    setError("");
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          "text/csv",
          "text/comma-separated-values",
          "text/plain",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-excel",
          "application/octet-stream",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      setBusy(true);
      const asset = res.assets[0];
      let bytes: Uint8Array;
      if (Platform.OS === "web" && (asset as any).file) {
        bytes = new Uint8Array(await (asset as any).file.arrayBuffer());
      } else {
        const b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
        bytes = base64ToBytes(b64);
      }
      const { sheets: read } = readSheetBytes(asset.name || "file.csv", bytes);
      const first = read.findIndex((s) => s.rows.some((r) => r.some((c) => String(c).trim())));
      if (first < 0) throw new Error("This file is empty.");
      const t = tableFromRows(read[first].rows);
      if (!t.rows.length) throw new Error("Only a heading row was found. Add your data under the headings.");
      setSheets(read);
      setSheetIndex(first);
      setFileName(asset.name || "file");
      setMapping(autoMap(type, t.headers, await savedMapping()));
      setStep("map");
    } catch (e: any) {
      setError(e?.message || "Couldn't read this file.");
    } finally {
      setBusy(false);
    }
  };

  const changeSheet = async (i: number) => {
    setSheetIndex(i);
    setMapping(autoMap(type, tableFromRows(sheets[i].rows).headers, await savedMapping()));
  };

  const missing = type.fields.filter((f) => f.required && mapping[f.key] == null);

  const live = useMemo(
    () => (step === "review" ? buildRecords(type, table.rows, mapping, { existing, clients }) : []),
    [step, type, table, mapping, existing, clients],
  );
  const records = frozen || live;
  const ready = records.filter((r) => !r.errors.length && (!r.duplicate || duplicateMode === "add"));
  const withErrors = records.filter((r) => r.errors.length);
  const duplicates = records.filter((r) => !r.errors.length && r.duplicate);

  const goReview = async () => {
    try {
      const byHeader: Record<string, string> = {};
      Object.entries(mapping).forEach(([k, i]) => {
        if (i != null) byHeader[k] = table.headers[i];
      });
      await AsyncStorage.setItem(SAVED_KEY(typeKey), JSON.stringify(byHeader));
    } catch {
      /* ignore */
    }
    setStep("review");
  };

  const runImport = async () => {
    const toSave = ready;
    setFrozen(records);
    setStep("importing");
    setProgress({ done: 0, total: toSave.length });
    const ctx = { toNaira: (v: any) => toNaira(Number(v) || 0) ?? 0, clients, existing };
    const out: Result[] = [];
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < toSave.length) {
        const rec = toSave[next++];
        try {
          await type.save(rec.values, ctx);
          out.push({ rec, ok: true });
        } catch (e: any) {
          out.push({ rec, ok: false, error: e?.message || "Failed" });
        }
        done += 1;
        setProgress({ done, total: toSave.length });
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, toSave.length) }, worker));
    setResults(out);
    setStep("done");
  };

  const reloadAndLeave = () => {
    if (!reloaded.current && results.some((r) => r.ok)) {
      reloaded.current = true;
      if (typeKey === "clients") useClientStore.getState().getClientsByTailor("").catch(() => {});
      if (typeKey === "inventory") useInventoryStore.getState().getInventoryByTailor("").catch(() => {});
      if (typeKey === "orders") useOrderStore.getState().getOrdersByTailor("").catch(() => {});
      if (typeKey === "invoices") useInvoiceStore.getState().getInvoicesByTailor("").catch(() => {});
    }
    router.replace(BACK[typeKey] as any);
  };

  const notImportedCsv = () => {
    const why = new Map<number, string>();
    withErrors.forEach((r) => r.rows.forEach((n) => why.set(n, r.errors.join("; "))));
    results.filter((r) => !r.ok).forEach((r) => r.rec.rows.forEach((n) => why.set(n, r.error || "Failed")));
    if (duplicateMode === "skip") duplicates.forEach((r) => r.rows.forEach((n) => why.set(n, `Skipped: already exists (${type.duplicateLabel})`)));
    const lines: string[][] = [[...table.headers, "Problem"]];
    [...why.entries()].sort((a, b) => a[0] - b[0]).forEach(([n, w]) => lines.push([...(table.rows[n - 2] || []), w]));
    return toCsv(lines);
  };

  const sample = (i: number | null | undefined) => {
    if (i == null) return "";
    const v = table.rows.find((r) => String(r[i] || "").trim())?.[i];
    return v ? String(v).slice(0, 40) : "";
  };

  const savedCount = results.filter((r) => r.ok).length;
  const failedCount = results.filter((r) => !r.ok).length;
  const stepIndex = { file: 0, map: 1, review: 2, importing: 3, done: 3 }[step];
  const shown = (r: ImportRecord) =>
    type.fields
      .filter((f) => mapping[f.key] != null)
      .slice(0, 3)
      .map((f) => r.values[f.key])
      .filter((v) => v != null && v !== "")
      .join(" · ");

  return (
    <View style={[styles.flex, { backgroundColor: bg, paddingTop: top }]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={styles.header}>
        <HapticTab style={styles.back} onPress={step === "importing" ? undefined : reloadAndLeave}>
          <ChevronLeft size={scale(20)} color={text} />
        </HapticTab>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: text }]}>Import {type.title.toLowerCase()}</Text>
          <Text style={[styles.steps, { color: sub }]}>
            {["Choose file", "Match columns", "Check", "Import"].map((s, i) => (
              <Text key={s} style={i === stepIndex ? styles.stepOn : undefined}>
                {i ? "  ·  " : ""}
                {i + 1}. {s}
              </Text>
            ))}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: spacing(120) }]} keyboardShouldPersistTaps="handled">
        {step === "file" && (
          <>
            <Pressable style={[styles.drop, { borderColor: border }]} onPress={chooseFile} disabled={busy}>
              {busy ? <ActivityIndicator color={Colors.primary} /> : <Upload size={scale(30)} color={Colors.primary} />}
              <Text style={[styles.dropTitle, { color: text }]}>Choose a file</Text>
              <Text style={[styles.dropSub, { color: sub }]}>CSV or Excel (.xlsx) · first row must be the column headings</Text>
            </Pressable>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={[styles.templateBox, { backgroundColor: card }]}>
              <FileSpreadsheet size={scale(18)} color={Colors.primary} />
              <Text style={[styles.templateText, { color: sub }]}>Starting from scratch? Get a template with the right columns.</Text>
              <Pressable style={styles.templateBtn} onPress={() => shareCsv(`fashiontally-${type.key}-template.csv`, toCsv(type.template)).catch(() => {})}>
                <Download size={scale(14)} color={Colors.primary} />
                <Text style={styles.templateBtnText}>Template</Text>
              </Pressable>
            </View>
          </>
        )}

        {step === "map" && (
          <>
            <View style={styles.fileLine}>
              <FileSpreadsheet size={scale(18)} color={Colors.primary} />
              <Text style={[styles.fileName, { color: text }]} numberOfLines={1}>
                {fileName}
              </Text>
              <Text style={{ color: sub }}>· {table.rows.length} rows</Text>
            </View>
            {sheets.length > 1 && (
              <Pressable style={[styles.select, { borderColor: border }]} onPress={() => setPickSheet(true)}>
                <Text style={{ color: text }}>Sheet: {sheets[sheetIndex]?.name}</Text>
                <ChevronDown size={scale(16)} color={sub} />
              </Pressable>
            )}
            <Text style={[styles.note, { color: sub }]}>
              Match each FashionTally field to a column in your file. We guessed from the headings; change any that are wrong.
              {type.groupBy ? " Lines with the same invoice number become one invoice with several items." : ""}
            </Text>
            {type.fields.map((f) => {
              const col = mapping[f.key];
              const isMissing = f.required && col == null;
              return (
                <View key={f.key} style={[styles.mapRow, { borderColor: isMissing ? "#fecaca" : border }]}>
                  <Text style={[styles.mapLabel, { color: text }]}>
                    {f.label}
                    {f.required ? <Text style={styles.req}> *</Text> : null}
                  </Text>
                  <Pressable style={[styles.select, { borderColor: border }]} onPress={() => setPickField(f.key)}>
                    <Text style={{ color: col == null ? sub : text, flex: 1 }} numberOfLines={1}>
                      {col == null ? "— Don't import —" : table.headers[col]}
                    </Text>
                    <ChevronDown size={scale(16)} color={sub} />
                  </Pressable>
                  {col != null && sample(col) ? <Text style={[styles.sample, { color: sub }]}>e.g. {sample(col)}</Text> : null}
                </View>
              );
            })}
            {missing.length ? <Text style={styles.error}>Match the required fields: {missing.map((f) => f.label).join(", ")}</Text> : null}
          </>
        )}

        {(step === "review" || step === "importing") && (
          <>
            <View style={styles.summary}>
              {[
                [ready.length, "ready", Colors.primary],
                [withErrors.length, "with problems", withErrors.length ? "#dc2626" : sub],
                [duplicates.length, "already exist", duplicates.length ? "#d97706" : sub],
              ].map(([n, l, c]) => (
                <View key={String(l)} style={[styles.sumBox, { backgroundColor: card }]}>
                  <Text style={[styles.sumNum, { color: c as string }]}>{n as number}</Text>
                  <Text style={[styles.sumLabel, { color: sub }]}>{l as string}</Text>
                </View>
              ))}
            </View>

            {step === "importing" ? (
              <View style={styles.progressWrap}>
                <View style={[styles.bar, { backgroundColor: card }]}>
                  <View style={[styles.barFill, { width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }]} />
                </View>
                <Text style={{ color: sub, textAlign: "center" }}>
                  Importing {progress.done} of {progress.total}… keep this screen open.
                </Text>
              </View>
            ) : (
              <>
                {duplicates.length > 0 && (
                  <View style={[styles.dupes, { backgroundColor: "rgba(217,119,6,0.08)" }]}>
                    <Text style={{ color: text, marginBottom: spacing(6) }}>
                      {duplicates.length} already in FashionTally ({type.duplicateLabel}):
                    </Text>
                    <View style={styles.row}>
                      {(["skip", "add"] as const).map((m) => (
                        <Pressable
                          key={m}
                          onPress={() => setDuplicateMode(m)}
                          style={[styles.chip, { borderColor: duplicateMode === m ? Colors.primary : border, backgroundColor: duplicateMode === m ? Colors.primary : "transparent" }]}
                        >
                          <Text style={{ color: duplicateMode === m ? "white" : text, fontFamily: "medium" }}>{m === "skip" ? "Skip them" : "Add anyway"}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
                {records.slice(0, 50).map((r) => (
                  <View key={r.rows.join("-")} style={[styles.recRow, { borderColor: border }]}>
                    <Text style={[styles.recRowNum, { color: sub }]}>Row {r.rows.length > 1 ? `${r.rows[0]}–${r.rows[r.rows.length - 1]}` : r.rows[0]}</Text>
                    <Text style={{ color: text }} numberOfLines={1}>
                      {shown(r)}
                      {type.groupBy ? ` · ${r.values.items?.length || 0} item(s)` : ""}
                    </Text>
                    <Text style={r.errors.length ? styles.bad : r.duplicate ? styles.warn : styles.ok}>
                      {r.errors.length ? r.errors.join("; ") : r.duplicate ? "Already exists" : "OK"}
                    </Text>
                  </View>
                ))}
                {records.length > 50 ? <Text style={[styles.note, { color: sub }]}>Showing the first 50 of {records.length}.</Text> : null}
              </>
            )}
          </>
        )}

        {step === "done" && (
          <View style={styles.done}>
            {savedCount > 0 ? <CheckCircle2 size={scale(48)} color={Colors.primary} /> : <AlertTriangle size={scale(48)} color="#d97706" />}
            <Text style={[styles.doneTitle, { color: text }]}>
              {savedCount} {type.singular}
              {savedCount === 1 ? "" : "s"} imported
            </Text>
            <Text style={{ color: sub, textAlign: "center" }}>
              {failedCount > 0 ? `${failedCount} failed while saving. ` : ""}
              {withErrors.length > 0 ? `${withErrors.length} had problems in the file. ` : ""}
              {duplicates.length > 0 && duplicateMode === "skip" ? `${duplicates.length} skipped because they already exist.` : ""}
            </Text>
            {results
              .filter((r) => !r.ok)
              .slice(0, 6)
              .map((r) => (
                <Text key={r.rec.rows.join("-")} style={styles.bad}>
                  Row {r.rec.rows[0]}: {r.error}
                </Text>
              ))}
            {(failedCount > 0 || withErrors.length > 0 || (duplicates.length > 0 && duplicateMode === "skip")) && (
              <Pressable style={styles.templateBtn} onPress={() => shareCsv(`fashiontally-${type.key}-not-imported.csv`, notImportedCsv()).catch(() => {})}>
                <Download size={scale(14)} color={Colors.primary} />
                <Text style={styles.templateBtnText}>Rows not imported</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: bottom + spacing(12), backgroundColor: bg, borderTopColor: border }]}>
        {step === "map" && <PrimaryButton title={`Check ${table.rows.length} rows`} onPress={goReview} props={{ disabled: missing.length > 0 }} />}
        {step === "review" && (
          <PrimaryButton
            title={`Import ${ready.length} ${type.singular}${ready.length === 1 ? "" : "s"}`}
            onPress={() => {
              if (!ready.length) return;
              Alert.alert(`Import ${ready.length} ${type.singular}${ready.length === 1 ? "" : "s"}?`, "They will be added to your account.", [
                { text: "Cancel", style: "cancel" },
                { text: "Import", onPress: runImport },
              ]);
            }}
            props={{ disabled: !ready.length }}
          />
        )}
        {step === "review" && (
          <Pressable onPress={() => setStep("map")} style={styles.linkBtn}>
            <Text style={{ color: sub }}>Back to columns</Text>
          </Pressable>
        )}
        {step === "done" && <PrimaryButton title="Done" onPress={reloadAndLeave} />}
      </View>

      {pickField && (
        <SelectFilterModal
          data={[{ label: "— Don't import —", value: "" }, ...table.headers.map((h, i) => ({ label: h, value: String(i) }))]}
          visible={!!pickField}
          selected={mapping[pickField] == null ? "" : String(mapping[pickField])}
          searchable={table.headers.length > 8}
          handleOption={(v) => setMapping((m) => ({ ...m, [pickField]: v === "" ? null : Number(v) }))}
          onClose={() => setPickField(null)}
        />
      )}
      {pickSheet && (
        <SelectFilterModal
          data={sheets.map((s, i) => ({ label: s.name, value: String(i) }))}
          visible={pickSheet}
          selected={String(sheetIndex)}
          handleOption={(v) => changeSheet(Number(v))}
          onClose={() => setPickSheet(false)}
        />
      )}
    </View>
  );
};

export default ImportScreen;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: spacing(8), paddingHorizontal: spacing(16), paddingVertical: spacing(12) },
  back: { width: 32, aspectRatio: 1, justifyContent: "center", alignItems: "center" },
  title: { fontFamily: "medium", fontSize: scaleFontSize(20) },
  steps: { fontSize: scaleFontSize(11), marginTop: 2 },
  stepOn: { color: Colors.primary, fontFamily: "medium" },
  body: { paddingHorizontal: spacing(16), gap: spacing(12) },
  drop: { alignItems: "center", gap: spacing(8), paddingVertical: spacing(36), borderWidth: 2, borderStyle: "dashed", borderRadius: 16 },
  dropTitle: { fontFamily: "medium", fontSize: scaleFontSize(16) },
  dropSub: { fontSize: scaleFontSize(12), textAlign: "center", paddingHorizontal: spacing(16) },
  error: { color: "#dc2626", fontFamily: "medium" },
  templateBox: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing(8), padding: spacing(12), borderRadius: 12 },
  templateText: { flex: 1, minWidth: 160, fontSize: scaleFontSize(13) },
  templateBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: Colors.primary, borderRadius: 8 },
  templateBtnText: { color: Colors.primary, fontFamily: "medium" },
  fileLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  fileName: { fontFamily: "medium", flexShrink: 1 },
  note: { fontSize: scaleFontSize(13) },
  mapRow: { gap: 6, padding: spacing(12), borderWidth: 1, borderRadius: 12 },
  mapLabel: { fontFamily: "medium" },
  req: { color: "#dc2626" },
  select: { ...Styles.input, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 0, paddingHorizontal: spacing(12) },
  sample: { fontSize: scaleFontSize(12) },
  summary: { flexDirection: "row", gap: spacing(8) },
  sumBox: { flex: 1, padding: spacing(10), borderRadius: 12 },
  sumNum: { fontFamily: "medium", fontSize: scaleFontSize(22) },
  sumLabel: { fontSize: scaleFontSize(11) },
  dupes: { padding: spacing(12), borderRadius: 12 },
  row: { flexDirection: "row", gap: spacing(8) },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderRadius: 999 },
  recRow: { gap: 2, paddingVertical: spacing(8), borderBottomWidth: 1 },
  recRowNum: { fontSize: scaleFontSize(11) },
  ok: { color: Colors.primary, fontFamily: "medium" },
  bad: { color: "#dc2626" },
  warn: { color: "#d97706" },
  progressWrap: { gap: spacing(10), paddingVertical: spacing(24) },
  bar: { height: 10, borderRadius: 999, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: Colors.primary },
  done: { alignItems: "center", gap: spacing(10), paddingVertical: spacing(24) },
  doneTitle: { fontFamily: "medium", fontSize: scaleFontSize(20) },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: spacing(16), paddingTop: spacing(12), borderTopWidth: 1, gap: spacing(6) },
  linkBtn: { alignItems: "center", paddingVertical: 6 },
});
