import { Colors } from "@/src/constants/theme";
import { scaleFontSize, spacing } from "@/src/utils/random";
import { Fragment, ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

/**
 * Shows the AI's reply: paragraphs, **bold**, "- " lists, "1. " lists, "### " headings
 * and markdown tables (scroll sideways when wide).
 */
const bold = (text: string, color: string): ReactNode =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part) ? (
      <Text key={i} style={{ fontFamily: "semibold", color }}>
        {part.slice(2, -2)}
      </Text>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );

const isTableLine = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const isDivider = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isNumber = (c: string) => /^[₦$€£-]?\s?[\d,.]+%?$/.test(c.replace(/\*\*/g, ""));

type Block =
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "table"; head: string[]; rows: string[][] };

function parse(text: string): Block[] {
  const lines = String(text || "").replace(/\r/g, "").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (isTableLine(line)) {
      const rows: string[][] = [];
      while (i < lines.length && (isTableLine(lines[i]) || !lines[i].trim())) {
        if (lines[i].trim() && !isDivider(lines[i])) rows.push(cells(lines[i]));
        i++;
      }
      if (rows.length) out.push({ t: "table", head: rows[0], rows: rows.slice(1) });
      continue;
    }
    if (/^#{1,6}\s/.test(line)) { out.push({ t: "h", text: line.replace(/^#+\s*/, "") }); i++; continue; }
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*•]\s+/, ""));
      out.push({ t: "ul", items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      out.push({ t: "ol", items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !isTableLine(lines[i]) && !/^(#{1,6}\s|\s*[-*•]\s+|\s*\d+[.)]\s+)/.test(lines[i])) para.push(lines[i++]);
    out.push({ t: "p", text: para.join("\n") });
  }
  return out;
}

export default function AiRichText({ text, isDark }: { text: string; isDark: boolean }) {
  const color = isDark ? "#e5e7eb" : "#1a1a1a";
  const muted = isDark ? "#9ca3af" : "#6b7280";
  const line = isDark ? "#1f3329" : "#e5e7eb";
  return (
    <View style={{ gap: spacing(8) }}>
      {parse(text).map((b, k) => {
        if (b.t === "p") return <Text key={k} style={[styles.p, { color }]}>{bold(b.text, color)}</Text>;
        if (b.t === "h") return <Text key={k} style={[styles.h, { color }]}>{bold(b.text, color)}</Text>;
        if (b.t === "ul" || b.t === "ol")
          return (
            <View key={k} style={{ gap: spacing(5) }}>
              {b.items.map((it, j) => (
                <View key={j} style={styles.li}>
                  <Text style={[styles.marker, { color: Colors.primary }]}>{b.t === "ol" ? `${j + 1}.` : "•"}</Text>
                  <Text style={[styles.p, { color, flex: 1 }]}>{bold(it, color)}</Text>
                </View>
              ))}
            </View>
          );
        return (
          <ScrollView key={k} horizontal showsHorizontalScrollIndicator={false} style={[styles.table, { borderColor: line }]}>
            <View>
              <View style={[styles.tr, { backgroundColor: "rgba(22,152,141,0.1)", borderColor: line }]}>
                {b.head.map((c, j) => (
                  <Text key={j} style={[styles.th, isNumber(c) && styles.num]}>{c.replace(/\*\*/g, "")}</Text>
                ))}
              </View>
              {b.rows.map((r, ri) => (
                <View key={ri} style={[styles.tr, { borderColor: line }, ri % 2 === 1 && { backgroundColor: "rgba(127,127,127,0.05)" }, ri === b.rows.length - 1 && { borderBottomWidth: 0 }]}>
                  {b.head.map((_h, j) => {
                    const c = r[j] ?? "";
                    return (
                      <Text key={j} style={[styles.td, { color: j === 0 ? color : muted }, isNumber(c) && [styles.num, { color }]]}>
                        {bold(c, color)}
                      </Text>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        );
      })}
    </View>
  );
}

const COL = 108;
const styles = StyleSheet.create({
  p: { fontFamily: "regular", fontSize: scaleFontSize(15), lineHeight: scaleFontSize(22) },
  h: { fontFamily: "semibold", fontSize: scaleFontSize(16), lineHeight: scaleFontSize(23), marginTop: spacing(4) },
  li: { flexDirection: "row", gap: spacing(8), paddingLeft: spacing(2) },
  marker: { fontFamily: "bold", fontSize: scaleFontSize(15), lineHeight: scaleFontSize(22), minWidth: 16 },
  table: { borderWidth: 1, borderRadius: 10, marginVertical: spacing(2) },
  tr: { flexDirection: "row", borderBottomWidth: 1 },
  th: {
    width: COL, paddingHorizontal: 10, paddingVertical: 8,
    fontFamily: "semibold", fontSize: scaleFontSize(11), color: Colors.primary, textTransform: "uppercase", letterSpacing: 0.4,
  },
  td: { width: COL, paddingHorizontal: 10, paddingVertical: 8, fontFamily: "regular", fontSize: scaleFontSize(13) },
  num: { textAlign: "right", fontFamily: "semibold" },
});
