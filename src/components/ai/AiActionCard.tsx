import { Colors } from "@/src/constants/theme";
import { tl } from "@/src/i18n";
import { AiAction } from "@/src/lib/aiApi";
import { scaleFontSize, spacing } from "@/src/utils/random";
import { LinearGradient } from "expo-linear-gradient";
import { AlertCircle, Check, Pencil, Plus } from "lucide-react-native";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

const BADGE: Record<AiAction["status"], { label: string; fg: string; bg: string }> = {
  pending: { label: "Needs your OK", fg: "#b45309", bg: "rgba(245,158,11,0.14)" },
  done: { label: "Saved", fg: "#12a150", bg: "rgba(18,161,80,0.12)" },
  failed: { label: "Not saved", fg: "#e5484d", bg: "rgba(229,72,77,0.12)" },
  cancelled: { label: "Cancelled", fg: "#7b8794", bg: "rgba(127,127,127,0.12)" },
};

/** "old → new": old crossed out, new highlighted */
function Value({ v, color, muted }: { v: string; color: string; muted: string }) {
  const parts = v.split(" → ");
  if (parts.length !== 2) return <Text style={[styles.val, { color }]}>{v}</Text>;
  return (
    <View style={styles.change}>
      <Text style={[styles.old, { color: muted }]}>{parts[0]}</Text>
      <Text style={styles.arrow}>→</Text>
      <Text style={styles.new}>{parts[1]}</Text>
    </View>
  );
}

/**
 * A change the AI prepared. Nothing is saved until the person taps Confirm.
 */
export default function AiActionCard({
  action,
  busy,
  isDark,
  onConfirm,
  onCancel,
}: {
  action: AiAction;
  busy: boolean;
  isDark: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { status = "pending", title, lines = [], error, kind = "" } = action;
  const isEdit = kind.startsWith("edit") || kind === "save_measurements";
  const c = {
    card: isDark ? "#0f1b17" : "#ffffff",
    soft: isDark ? "#0c1613" : "#f5f8f7",
    line: isDark ? "#1f3329" : "#e5e7eb",
    text: isDark ? "#e5e7eb" : "#1a1a1a",
    muted: isDark ? "#8a9a94" : "#7b8794",
  };
  const edge = status === "done" ? "#12a150" : status === "failed" ? "#e5484d" : status === "cancelled" ? c.line : Colors.primary;
  const badge = BADGE[status] || BADGE.pending;

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: status === "pending" ? "rgba(22,152,141,0.3)" : c.line }, status === "cancelled" && { opacity: 0.6 }]}>
      <View style={[styles.edge, { backgroundColor: edge }]} />

      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: status === "done" ? "rgba(18,161,80,0.12)" : isEdit ? "rgba(245,158,11,0.14)" : "rgba(22,152,141,0.12)" }]}>
          {isEdit ? (
            <Pencil size={15} color={status === "done" ? "#12a150" : "#d97706"} strokeWidth={2.3} />
          ) : (
            <Plus size={17} color={status === "done" ? "#12a150" : Colors.primary} strokeWidth={2.6} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: c.muted }]}>{isEdit ? tl("CHANGE TO SAVE") : tl("NEW RECORD")}</Text>
          <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.badgeText, { color: badge.fg }]}>{tl(badge.label)}</Text>
        </View>
      </View>

      {lines.length > 0 && (
        <View style={[styles.lines, { backgroundColor: c.soft, borderColor: c.line }]}>
          {lines.map(([k, v], i) => (
            <View key={i} style={[styles.row, i < lines.length - 1 && { borderBottomWidth: 1, borderColor: c.line, borderStyle: "dashed" }]}>
              <Text style={[styles.label, { color: c.muted }]}>{k}</Text>
              <View style={{ flex: 1 }}>
                <Value v={v} color={c.text} muted={c.muted} />
              </View>
            </View>
          ))}
        </View>
      )}

      {status === "done" && (
        <View style={[styles.result, { backgroundColor: "rgba(18,161,80,0.1)" }]}>
          <View style={[styles.dot, { backgroundColor: "#12a150" }]}><Check size={12} color="white" strokeWidth={3} /></View>
          <Text style={[styles.resultText, { color: "#12a150" }]}>{tl("Saved to your FashionTally.")}</Text>
        </View>
      )}
      {status === "cancelled" && (
        <View style={[styles.result, { backgroundColor: "rgba(127,127,127,0.08)" }]}>
          <Text style={[styles.resultText, { color: c.muted }]}>{tl("Cancelled — nothing was saved.")}</Text>
        </View>
      )}
      {status === "failed" && (
        <View style={[styles.result, { backgroundColor: "rgba(229,72,77,0.1)", alignItems: "flex-start" }]}>
          <View style={[styles.dot, { backgroundColor: "#e5484d" }]}><AlertCircle size={12} color="white" strokeWidth={3} /></View>
          <Text style={[styles.resultText, { color: "#e5484d", flex: 1 }]}>{error || tl("Could not save")}</Text>
        </View>
      )}

      {(status === "pending" || status === "failed") && (
        <>
          <View style={styles.btns}>
            <Pressable
              onPress={onCancel}
              disabled={busy}
              style={({ pressed }) => [styles.cancel, { borderColor: c.line }, pressed && { opacity: 0.7 }]}
            >
              <Text style={[styles.cancelText, { color: c.muted }]}>{tl("Cancel")}</Text>
            </Pressable>
            <Pressable onPress={onConfirm} disabled={busy} style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
              <LinearGradient colors={["#22c3b3", Colors.primary, "#1a4d3a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.confirm}>
                {busy ? <ActivityIndicator size="small" color="white" /> : <Check size={16} color="white" strokeWidth={2.8} />}
                <Text style={styles.confirmText}>
                  {busy ? tl("Saving…") : status === "failed" ? tl("Try again") : tl("Confirm")}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
          {status === "pending" && (
            <Text style={[styles.hint, { color: c.muted }]}>{tl("Nothing is saved until you tap Confirm.")}</Text>
          )}
        </>
      )}
      {status !== "pending" && status !== "failed" && <View style={{ height: spacing(4) }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing(10),
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#0f2823",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  edge: { height: 3 },
  head: { flexDirection: "row", alignItems: "center", gap: spacing(10), padding: spacing(12), paddingBottom: spacing(8) },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  kicker: { fontFamily: "semibold", fontSize: scaleFontSize(10), letterSpacing: 0.8 },
  title: { fontFamily: "semibold", fontSize: scaleFontSize(14), lineHeight: scaleFontSize(19) },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontFamily: "semibold", fontSize: scaleFontSize(10) },
  lines: { marginHorizontal: spacing(12), borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing(10) },
  row: { flexDirection: "row", gap: spacing(10), paddingVertical: spacing(7) },
  label: { width: "36%", fontFamily: "regular", fontSize: scaleFontSize(12.5) },
  val: { fontFamily: "semibold", fontSize: scaleFontSize(13) },
  change: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  old: { fontFamily: "regular", fontSize: scaleFontSize(13), textDecorationLine: "line-through" },
  arrow: { color: Colors.primary, fontFamily: "bold", fontSize: scaleFontSize(13) },
  new: {
    fontFamily: "semibold", fontSize: scaleFontSize(13), color: Colors.primaryDark,
    backgroundColor: "rgba(22,152,141,0.12)", paddingHorizontal: 6, borderRadius: 5, overflow: "hidden",
  },
  result: {
    flexDirection: "row", alignItems: "center", gap: spacing(8),
    marginHorizontal: spacing(12), marginTop: spacing(10), padding: spacing(9), borderRadius: 10,
  },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  resultText: { fontFamily: "semibold", fontSize: scaleFontSize(12.5) },
  btns: { flexDirection: "row", gap: spacing(8), paddingHorizontal: spacing(12), paddingTop: spacing(12) },
  cancel: { width: "34%", borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingVertical: spacing(10) },
  cancelText: { fontFamily: "semibold", fontSize: scaleFontSize(13.5) },
  confirm: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 10, paddingVertical: spacing(10) },
  confirmText: { color: "white", fontFamily: "semibold", fontSize: scaleFontSize(13.5) },
  hint: { textAlign: "center", fontFamily: "regular", fontSize: scaleFontSize(11), marginTop: spacing(8), marginBottom: spacing(10) },
});
