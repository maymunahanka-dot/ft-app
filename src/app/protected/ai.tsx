import AiActionCard from "@/src/components/ai/AiActionCard";
import AiRichText from "@/src/components/ai/AiRichText";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { tl } from "@/src/i18n";
import {
  AiAction,
  AiError,
  AiMessage,
  AiUsage,
  actionIsAllowed,
  getAiChat,
  reportAiAction,
  resetAiUsage,
  runAiAction,
  sendAiMessage,
  startNewAiChat,
} from "@/src/lib/aiApi";
import { useVoiceInput } from "@/src/lib/voiceInput";
import { useAppointmentStore } from "@/src/stores/appointmentSlice";
import { useClientStore } from "@/src/stores/clientSlice";
import { useInventoryStore } from "@/src/stores/inventorySlice";
import { useInvoiceStore } from "@/src/stores/invoiceSlice";
import { useOrderStore } from "@/src/stores/orderSlice";
import { scaleFontSize, spacing } from "@/src/utils/random";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowLeft, ArrowUp, Mic, Sparkles, Square, SquarePen } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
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

const GRAD = ["#22c3b3", Colors.primary, "#1a4d3a"] as const;

const SUGGESTIONS = [
  { icon: "₦", title: "Who owes me money?", sub: "Unpaid invoices and balances" },
  { icon: "📅", title: "What orders are due this week?", sub: "Deliveries coming up" },
  { icon: "📦", title: "Which stock is running low?", sub: "Fabric and materials to restock" },
  { icon: "＋", title: "Add a new client", sub: "I'll prepare it for you to confirm" },
];

/** Refresh the lists in the app after a confirmed change */
const refreshFor = (kind: string) => {
  try {
    if (kind.includes("client") || kind === "save_measurements") useClientStore.getState().getClientsByTailor("");
    if (kind.includes("order")) useOrderStore.getState().getOrdersByTailor("");
    if (kind.includes("invoice")) useInvoiceStore.getState().getInvoicesByTailor("");
    if (kind.includes("inventory")) useInventoryStore.getState().getInventoryByTailor("");
    if (kind.includes("appointment")) useAppointmentStore.getState().getAppointmentsByTailor("");
  } catch {
    /* a refresh failing must not hide that the save worked */
  }
};

function TypingDots() {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(d, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(d, { toValue: 0.3, duration: 300, useNativeDriver: true }),
          Animated.delay((2 - i) * 150),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);
  return (
    <View style={{ flexDirection: "row", gap: 5, paddingVertical: 8 }}>
      {dots.map((d, i) => (
        <Animated.View key={i} style={[styles.dot, { opacity: d, transform: [{ scale: d }] }]} />
      ))}
    </View>
  );
}

function Logo({ size = 30, radius = 10, icon = 16 }: { size?: number; radius?: number; icon?: number }) {
  return (
    <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: radius, alignItems: "center", justifyContent: "center" }}>
      <Sparkles size={icon} color="white" strokeWidth={2.2} />
    </LinearGradient>
  );
}

export default function AiScreen() {
  const { i18n } = useTranslation(); // re-render when the language changes
  const { isDark } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const c = {
    bg: isDark ? "#07100d" : "#ffffff",
    card: isDark ? "#0f1b17" : "#ffffff",
    soft: isDark ? "#0c1613" : "#f5f8f7",
    line: isDark ? "#1f3329" : "#e5e7eb",
    text: isDark ? "#e5e7eb" : "#1a1a1a",
    muted: isDark ? "#8a9a94" : "#7b8794",
    tint: isDark ? "rgba(32,163,158,0.14)" : "rgba(22,152,141,0.1)",
  };

  // Load the open chat
  useEffect(() => {
    getAiChat()
      .then((d) => {
        setChatId(d.chatId);
        setMessages((d.messages || []).map((m) => ({ role: m.role, content: m.content, actions: m.actions || [] })));
        setUsage(d.usage);
      })
      .catch((e: AiError) => {
        if (e.code === "AI_NOT_SET_UP") setUnavailable(true);
        setError(e.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const scrollDown = useCallback(() => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, []);
  useEffect(scrollDown, [messages.length, sending, scrollDown]);

  // Keep the message box just above the keyboard. iOS: KeyboardAvoidingView lifts it.
  // Android (edge-to-edge): the page does not shrink when the keyboard opens, so we lift it
  // ourselves. The keyboard height Android reports leaves out the navigation bar, so that is added.
  const [kbHeight, setKbHeight] = useState(0);
  const fullHeight = useRef(0); // page height with the keyboard closed
  const [shrunkBy, setShrunkBy] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => {
      setKbHeight(e.endCoordinates.height);
      scrollDown();
    });
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setKbHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [scrollDown]);
  const composerBottom =
    !kbHeight ? Math.max(bottom, spacing(10))
    : Platform.OS === "ios" ? spacing(8)
    : Math.max(0, kbHeight + bottom - shrunkBy) + spacing(8);
  const limitReached = !!usage && usage.remaining <= 0;

  // Voice note → text (phone speech recognition, no AI tokens)
  const voice = useVoiceInput({
    lang: String(i18n.language || "").startsWith("fr") ? "fr-FR" : "en-NG",
    onText: setInput,
    onError: (m) => setError(tl(m)),
  });

  const send = async (textArg?: string) => {
    const text = String(textArg ?? input).trim();
    if (!text || sending || unavailable || limitReached) return;
    if (voice.listening) voice.stop();
    setInput("");
    setError("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setSending(true);
    try {
      const d = await sendAiMessage(text, chatId);
      setChatId(d.chatId);
      setUsage(d.usage);
      setMessages((m) => {
        const next = [...m];
        if (d.newChat) {
          const q = next.pop()!;
          next.length = 0;
          next.push({ role: "note", content: d.carriedOver ? `${tl("New chat started. I remember:")} ${d.carriedOver}` : tl("New chat started.") });
          next.push(q);
        }
        next.push({ role: "assistant", content: d.reply, actions: d.actions || [] });
        return next;
      });
    } catch (e: any) {
      if (e?.usage) setUsage(e.usage);
      if (e?.code === "AI_NOT_SET_UP") setUnavailable(true);
      setError(tl(e?.message || "Something went wrong. Please try again."));
      setMessages((m) => m.slice(0, -1)); // take the unanswered question back…
      setInput(text); // …and put it back in the box
    } finally {
      setSending(false);
    }
  };

  const newChat = async () => {
    if (sending) return;
    try {
      await startNewAiChat();
      setChatId(null);
      setMessages([]);
      setError("");
    } catch (e: any) {
      setError(e?.message || "");
    }
  };

  const resetLimit = async () => {
    try {
      setUsage(await resetAiUsage());
      setError("");
    } catch (e: any) {
      setError(e?.message || "");
    }
  };

  // ── draft changes: nothing is saved until Confirm ──
  const setActionState = (id: string, patch: Partial<AiAction>) =>
    setMessages((list) =>
      list.map((m) => (m.actions?.some((a) => a.id === id) ? { ...m, actions: m.actions!.map((a) => (a.id === id ? { ...a, ...patch } : a)) } : m)),
    );

  const confirmAction = async (a: AiAction) => {
    if (busyAction || a.status === "done") return;
    if (!actionIsAllowed(a)) {
      setActionState(a.id, { status: "failed", error: tl("This change is not allowed.") });
      return;
    }
    setBusyAction(a.id);
    try {
      await runAiAction(a);
      setActionState(a.id, { status: "done", error: undefined });
      reportAiAction(chatId, a.id, "done");
      refreshFor(a.kind);
    } catch (e: any) {
      const msg = e?.message || tl("Could not save");
      setActionState(a.id, { status: "failed", error: msg });
      reportAiAction(chatId, a.id, "failed", msg);
    } finally {
      setBusyAction(null);
    }
  };

  const cancelAction = (a: AiAction) => {
    if (busyAction || a.status === "done") return;
    setActionState(a.id, { status: "cancelled" });
    reportAiAction(chatId, a.id, "cancelled");
  };

  const canSend = !!input.trim() && !sending && !unavailable && !limitReached;

  return (
    <View
      style={[styles.flex, { backgroundColor: c.bg }]}
      onLayout={(e) => {
        // some phones do shrink the page for the keyboard: don't lift twice there
        const h = e.nativeEvent.layout.height;
        fullHeight.current = Math.max(fullHeight.current, h);
        setShrunkBy(fullHeight.current - h);
      }}
    >
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: top + spacing(8), borderColor: c.line, backgroundColor: c.bg }]}>
        <Pressable hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/Dashboard" as any))} style={styles.iconBtn}>
          <ArrowLeft size={22} color={c.text} />
        </Pressable>
        <View style={styles.headerMid}>
          <View>
            <Logo size={36} radius={11} icon={19} />
            <View style={[styles.online, { borderColor: c.bg }]} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>{tl("FashionTally AI")}</Text>
            {usage && (
              <View style={[styles.usage, { backgroundColor: c.tint }]}>
                <View style={styles.usageDot} />
                <Text style={styles.usageText}>{usage.remaining}/{usage.limit} {tl("left today")}</Text>
              </View>
            )}
          </View>
        </View>
        <Pressable hitSlop={12} onPress={newChat} disabled={sending} style={[styles.iconBtn, { borderColor: c.line, borderWidth: 1 }, sending && { opacity: 0.4 }]} accessibilityLabel={tl("New chat")}>
          <SquarePen size={19} color={c.text} />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[styles.body, messages.length === 0 && { flexGrow: 1, justifyContent: "center" }]}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={scrollDown}
          onLayout={scrollDown} // stay on the last message when the keyboard opens
        >
          {loading ? (
            <ActivityIndicator color={Colors.primary} />
          ) : messages.length === 0 && !unavailable ? (
            <View style={styles.welcome}>
              <Logo size={62} radius={20} icon={30} />
              <Text style={[styles.welcomeTitle, { color: c.text }]}>{tl("How can I help today?")}</Text>
              <Text style={[styles.welcomeText, { color: c.muted }]}>
                {tl("Ask about your clients, orders, invoices, appointments, stock or money — or ask me to add or update something.")}
              </Text>
              <View style={styles.grid}>
                {SUGGESTIONS.map((s) => (
                  <Pressable
                    key={s.title}
                    disabled={sending || limitReached}
                    onPress={() => send(tl(s.title))}
                    style={({ pressed }) => [styles.sugg, { backgroundColor: c.card, borderColor: c.line }, pressed && { borderColor: Colors.primary, transform: [{ scale: 0.98 }] }]}
                  >
                    <View style={[styles.suggIcon, { backgroundColor: c.tint }]}>
                      <Text style={styles.suggIconText}>{s.icon}</Text>
                    </View>
                    <Text style={[styles.suggTitle, { color: c.text }]}>{tl(s.title)}</Text>
                    <Text style={[styles.suggSub, { color: c.muted }]}>{tl(s.sub)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            messages.map((m, i) =>
              m.role === "note" ? (
                <View key={i} style={[styles.note, { backgroundColor: c.tint }]}>
                  <Text style={styles.noteText}>{m.content}</Text>
                </View>
              ) : m.role === "user" ? (
                <View key={i} style={styles.userRow}>
                  <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.userBubble}>
                    <Text style={styles.userText}>{m.content}</Text>
                  </LinearGradient>
                </View>
              ) : (
                <View key={i} style={styles.aiRow}>
                  <View style={styles.aiHead}>
                    <Logo size={26} radius={8} icon={14} />
                    <Text style={[styles.aiName, { color: c.muted }]}>{tl("FashionTally AI")}</Text>
                  </View>
                  <AiRichText text={m.content} isDark={isDark} />
                  {(m.actions || []).map((a) => (
                    <AiActionCard
                      key={a.id}
                      action={a}
                      busy={busyAction === a.id}
                      isDark={isDark}
                      onConfirm={() => confirmAction(a)}
                      onCancel={() => cancelAction(a)}
                    />
                  ))}
                </View>
              ),
            )
          )}

          {sending && (
            <View style={styles.aiRow}>
              <View style={styles.aiHead}>
                <Logo size={26} radius={8} icon={14} />
                <TypingDots />
              </View>
            </View>
          )}
        </ScrollView>

        {(!!error || unavailable || limitReached) && (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              {unavailable
                ? tl("The assistant is not available right now.")
                : limitReached && !error
                  ? tl("You've reached today's assistant limit. It resets tomorrow.")
                  : error}
            </Text>
            {limitReached && usage?.canReset && (
              <Pressable onPress={resetLimit} style={styles.resetBtn}>
                <Text style={styles.resetText}>{tl("Reset (testing)")}</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Composer */}
        <View style={[styles.composerWrap, { paddingBottom: composerBottom, backgroundColor: c.bg }]}>
          <View style={[styles.composer, { backgroundColor: c.card, borderColor: c.line }]}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={voice.listening ? tl("Listening… speak now") : tl("Message FashionTally AI…")}
              placeholderTextColor={c.muted}
              multiline
              maxLength={1000}
              editable={!unavailable}
              style={[styles.input, { color: c.text }]}
            />
            {voice.supported && !unavailable && (
              <Pressable
                onPress={() => (voice.listening ? voice.stop() : (setError(""), voice.start(input)))}
                disabled={sending || limitReached}
                accessibilityLabel={voice.listening ? tl("Stop voice note") : tl("Voice note")}
                style={[styles.send, voice.listening ? styles.micOn : { backgroundColor: c.soft }, (sending || limitReached) && { opacity: 0.4 }]}
              >
                {voice.listening ? <Square size={15} color="white" fill="white" /> : <Mic size={19} color={Colors.primary} strokeWidth={2.3} />}
              </Pressable>
            )}
            <Pressable onPress={() => send()} disabled={!canSend} accessibilityLabel={tl("Send")}>
              {canSend ? (
                <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.send}>
                  <ArrowUp size={20} color="white" strokeWidth={2.6} />
                </LinearGradient>
              ) : (
                <View style={[styles.send, { backgroundColor: c.soft }]}>
                  <ArrowUp size={20} color={c.muted} strokeWidth={2.6} />
                </View>
              )}
            </Pressable>
          </View>
          {!kbHeight && <Text style={[styles.disclaimer, { color: c.muted }]}>{tl("AI can make mistakes. Check important numbers.")}</Text>}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(10),
    paddingHorizontal: spacing(14),
    paddingBottom: spacing(10),
    borderBottomWidth: 1,
  },
  headerMid: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing(10) },
  iconBtn: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  online: {
    position: "absolute", right: -2, bottom: -2, width: 11, height: 11, borderRadius: 6,
    backgroundColor: "#22c55e", borderWidth: 2,
  },
  title: { fontFamily: "semibold", fontSize: scaleFontSize(16), lineHeight: scaleFontSize(22) },
  usage: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  usageDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.primary },
  usageText: { fontFamily: "semibold", fontSize: scaleFontSize(11), color: Colors.primary },

  body: { padding: spacing(16), gap: spacing(18) },
  welcome: { alignItems: "center", gap: spacing(8) },
  welcomeTitle: { fontFamily: "bold", fontSize: scaleFontSize(22), lineHeight: scaleFontSize(30), marginTop: spacing(10) },
  welcomeText: { fontFamily: "regular", fontSize: scaleFontSize(13.5), lineHeight: scaleFontSize(20), textAlign: "center", maxWidth: 320, marginBottom: spacing(10) },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing(10), width: "100%" },
  sugg: { width: "48%", flexGrow: 1, borderWidth: 1, borderRadius: 14, padding: spacing(12), gap: 2 },
  suggIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  suggIconText: { color: Colors.primary, fontFamily: "bold", fontSize: scaleFontSize(14) },
  suggTitle: { fontFamily: "semibold", fontSize: scaleFontSize(13), lineHeight: scaleFontSize(18) },
  suggSub: { fontFamily: "regular", fontSize: scaleFontSize(11.5), lineHeight: scaleFontSize(16) },

  userRow: { alignItems: "flex-end" },
  userBubble: { maxWidth: "84%", paddingHorizontal: spacing(14), paddingVertical: spacing(10), borderRadius: 18, borderBottomRightRadius: 6 },
  userText: { color: "white", fontFamily: "regular", fontSize: scaleFontSize(15), lineHeight: scaleFontSize(21) },
  aiRow: { gap: spacing(8) },
  aiHead: { flexDirection: "row", alignItems: "center", gap: spacing(8) },
  aiName: { fontFamily: "semibold", fontSize: scaleFontSize(12) },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.primary },
  note: { alignSelf: "center", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, maxWidth: "92%" },
  noteText: { color: Colors.primary, fontFamily: "regular", fontSize: scaleFontSize(12), textAlign: "center" },

  banner: {
    marginHorizontal: spacing(14), marginBottom: spacing(6), padding: spacing(10), borderRadius: 12,
    backgroundColor: "rgba(229,72,77,0.1)", borderWidth: 1, borderColor: "rgba(229,72,77,0.25)",
  },
  bannerText: { color: "#e5484d", fontFamily: "regular", fontSize: scaleFontSize(12.5), lineHeight: scaleFontSize(18) },
  resetBtn: { alignSelf: "flex-start", marginTop: 8, borderWidth: 1, borderColor: "#e5484d", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  resetText: { color: "#e5484d", fontFamily: "semibold", fontSize: scaleFontSize(12) },

  composerWrap: { paddingHorizontal: spacing(14), paddingTop: spacing(8) },
  composer: {
    flexDirection: "row", alignItems: "flex-end", gap: spacing(8),
    borderWidth: 1, borderRadius: 18, paddingLeft: spacing(14), paddingRight: 6, paddingVertical: 6,
  },
  input: {
    flex: 1, maxHeight: 120, minHeight: 38, paddingTop: 9, paddingBottom: 9,
    fontFamily: "regular", fontSize: scaleFontSize(15),
  },
  micOn: { backgroundColor: "#e5484d" },
  send: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  disclaimer: { textAlign: "center", fontFamily: "regular", fontSize: scaleFontSize(10.5), marginTop: spacing(6) },
});
