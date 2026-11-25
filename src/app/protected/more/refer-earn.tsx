import { HapticTab } from "@/src/components/haptic-tab";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { tl } from "@/src/i18n";
import { apiFetch } from "@/src/lib/apiClient";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft, Gift, Landmark, MessageCircle, Share2, Wallet } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * More → Refer & Earn. Same data as the website's Settings → Refer & Earn (backend /api/referral):
 * code and link, sharing, numbers, rewards, bank details and payout requests.
 * Payouts are bank transfers made by the FashionTally team (no wallet).
 */

type Money = { earned: number; pending: number; available: number; inPayout: number; paidOut: number };
type ReferralData = {
  enabled: boolean;
  code: string;
  link: string;
  rewards: Record<string, number>;
  minPayout: number;
  holdDays: number;
  suspended: boolean;
  stats: { clicks: number; signups: number; paid: number; waitingToPay: number };
  money: Money;
  canRequestPayout: boolean;
  bank: { bankName: string; accountName: string; accountNumberEnd: string } | null;
  referrals: { id: string; name: string; joinedAt: string; status: string; plan: string; reward: number; rewardStatus: string }[];
  payouts: { id: string; amount: number; status: string; reference: string; rejectReason: string; requestedAt: string; paidAt: string | null }[];
};

const naira = (n: number) => `₦${Number(n || 0).toLocaleString("en-NG")}`;
const planName = (p: string) => (p ? p.charAt(0) + p.slice(1).toLowerCase() : "");
const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
const REWARD_LABEL: Record<string, string> = { pending: "Pending", eligible: "Ready", paid: "Paid out", reversed: "Reversed", review: "Being checked" };
const PAYOUT_LABEL: Record<string, string> = { requested: "Requested", approved: "Approved", paid: "Paid", rejected: "Not approved" };

const ReferEarnScreen = () => {
  const { isDark } = useTheme();
  const [data, setData] = useState<ReferralData | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState("");
  const [bankOpen, setBankOpen] = useState(false);
  const [bank, setBank] = useState({ bankName: "", accountNumber: "", accountName: "" });

  const c = {
    bg: isDark ? "#0f0f0f" : "white",
    text: isDark ? Colors.text.white : Colors.text.black,
    sub: isDark ? "rgba(160,160,160,1)" : "rgba(54, 65, 83, 1)",
    card: isDark ? "rgba(255,255,255,0.05)" : "rgba(249,250,251,1)",
    border: isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder,
    input: isDark ? "rgba(30,30,30,1)" : "white",
    placeholder: isDark ? "rgba(100,100,100,1)" : Colors.grayText,
  };

  const load = useCallback(async () => {
    try {
      // the server replies { success, data }
      setData((await apiFetch<{ data: ReferralData }>("/referral/me")).data);
      setError("");
    } catch (e: any) {
      setError(e?.message || tl("Couldn't load Refer & Earn."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shareText = data ? `${tl("I use FashionTally to run my fashion business. Sign up with my referral code")} ${data.code}: ${data.link}` : "";

  const share = () => Share.share({ message: shareText }).catch(() => {});
  const shareWhatsApp = async () => {
    const url = `whatsapp://send?text=${encodeURIComponent(shareText)}`;
    const can = await Linking.canOpenURL(url).catch(() => false);
    Linking.openURL(can ? url : `https://wa.me/?text=${encodeURIComponent(shareText)}`).catch(() => share());
  };

  const saveBank = async () => {
    setBusy("bank");
    try {
      await apiFetch("/referral/bank", { method: "PUT", body: JSON.stringify(bank) });
      setBankOpen(false);
      await load();
    } catch (e: any) {
      Alert.alert(tl("Bank details"), e?.message || tl("Could not save. Please try again."));
    } finally {
      setBusy("");
    }
  };

  const requestPayout = () => {
    if (!data?.bank) return;
    Alert.alert(
      tl("Request payout"),
      `${tl("Request a payout of")} ${naira(data.money.available)} ${tl("to your bank account ending")} ${data.bank.accountNumberEnd}?`,
      [
        { text: tl("Cancel"), style: "cancel" },
        {
          text: tl("Request"),
          onPress: async () => {
            setBusy("payout");
            try {
              await apiFetch("/referral/payout", { method: "POST" });
              Alert.alert(tl("Payout requested"), tl("Our team will review it and send the money to your bank account."));
              await load();
            } catch (e: any) {
              Alert.alert(tl("Request payout"), e?.message || tl("Could not request the payout."));
            } finally {
              setBusy("");
            }
          },
        },
      ],
    );
  };

  const openPayout = data?.payouts.find((p) => p.status === "requested" || p.status === "approved");
  const progress = data ? Math.min(1, data.money.available / (data.minPayout || 1)) : 0;
  // Card colours for this theme (Card lives outside the component so inputs keep focus while typing)
  const cardColors = { backgroundColor: c.card, borderColor: c.border };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top"]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={s.header}>
        <HapticTab style={s.back} onPress={() => router.replace("/(tabs)/More")}>
          <ChevronLeft size={scale(20)} color={c.sub} strokeWidth={1.5} />
        </HapticTab>
        <View style={{ gap: spacing(4) }}>
          <Text style={[s.reg24, { color: c.text }]}>{tl("Growth Partner")}</Text>
          <Text style={[Styles.reg14, { color: c.sub }]}>{tl("Invite designers, earn cash")}</Text>
        </View>
      </View>

      {!data ? (
        <View style={s.center}>
          {error ? (
            <>
              <Text style={[Styles.reg14, { color: c.sub, textAlign: "center" }]}>{error}</Text>
              <Pressable onPress={load} style={[s.btn, { marginTop: spacing(12) }]}>
                <Text style={s.btnText}>{tl("Try again")}</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color={Colors.primary} />
          )}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: spacing(40), gap: spacing(14) }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={Colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {!data.enabled && <Text style={[s.note, { color: c.text }]}>{tl("Refer & Earn is paused right now. Your rewards are safe.")}</Text>}
          {data.suspended && <Text style={[s.note, s.noteError]}>{tl("Your referral account is on hold. Please contact support.")}</Text>}

          {/* Hero */}
          <View style={s.hero}>
            <Gift size={scale(22)} color="white" />
            <Text style={s.heroTitle}>{tl("Earn cash for every designer you bring")}</Text>
            <Text style={s.heroSub}>{tl("When someone signs up with your code and pays for two months in a row (or one year), you earn:")}</Text>
            <View style={s.rewards}>
              {["STARTER", "GROWTH", "PROFESSIONAL"].map((p) => (
                <View key={p} style={s.rewardBox}>
                  <Text style={s.rewardAmount}>{naira(data.rewards?.[p])}</Text>
                  <Text style={s.rewardPlan}>{planName(p)}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Code */}
          <Card colors={cardColors}>
            <Text style={[s.label, { color: c.sub }]}>{tl("YOUR REFERRAL CODE")}</Text>
            <Text selectable style={[s.code, { color: c.text }]}>{data.code}</Text>
            <Text style={[s.small, { color: c.sub }]}>{tl("Friends type this code when they sign up in the app, or open your link on the website:")}</Text>
            <Text selectable numberOfLines={1} style={[s.small, { color: Colors.primary }]}>{data.link}</Text>
            <View style={s.row}>
              <Pressable style={[s.btn, s.btnWa, { flex: 1 }]} onPress={shareWhatsApp}>
                <MessageCircle size={scale(16)} color="white" />
                <Text style={s.btnText}>WhatsApp</Text>
              </Pressable>
              <Pressable style={[s.btn, { flex: 1 }]} onPress={share}>
                <Share2 size={scale(16)} color="white" />
                <Text style={s.btnText}>{tl("Share or copy")}</Text>
              </Pressable>
            </View>
          </Card>

          {/* Numbers */}
          <View style={s.grid}>
            {[
              [data.stats.clicks, "Link clicks"],
              [data.stats.signups, "Sign-ups"],
              [data.stats.paid, "Subscribed"],
              [data.stats.waitingToPay, "Not subscribed yet"],
            ].map(([n, label]) => (
              <View key={label as string} style={[s.stat, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={[s.statNum, { color: c.text }]}>{n as number}</Text>
                <Text style={[s.small, { color: c.sub }]}>{tl(label as string)}</Text>
              </View>
            ))}
          </View>

          {/* Money */}
          <Card colors={cardColors}>
            <View style={[s.row, { alignItems: "center" }]}>
              <Wallet size={scale(20)} color={Colors.primary} />
              <View>
                <Text style={[s.label, { color: c.sub }]}>{tl("READY TO WITHDRAW")}</Text>
                <Text style={[s.big, { color: c.text }]}>{naira(data.money.available)}</Text>
              </View>
            </View>
            <View style={[s.meter, { backgroundColor: c.border }]}>
              <View style={[s.meterFill, { width: `${progress * 100}%` }]} />
            </View>
            <Text style={[s.small, { color: c.sub }]}>
              {data.money.available >= data.minPayout
                ? tl("You can request a payout.")
                : `${naira(Math.max(0, data.minPayout - data.money.available))} ${tl("more to reach the")} ${naira(data.minPayout)} ${tl("minimum payout.")}`}
            </Text>
            {[
              ["Pending", data.money.pending],
              ["In a payout", data.money.inPayout],
              ["Total earned", data.money.earned],
              ["Paid to you", data.money.paidOut],
            ].map(([label, v]) => (
              <View key={label as string} style={s.moneyRow}>
                <Text style={[Styles.reg14, { color: c.sub }]}>{tl(label as string)}</Text>
                <Text style={[Styles.reg14, { color: c.text, fontFamily: "semibold" }]}>{naira(v as number)}</Text>
              </View>
            ))}
            <Text style={[s.small, { color: c.sub }]}>
              {tl("New rewards wait")} {data.holdDays} {tl("days after the payment before they're ready.")}
            </Text>
          </Card>

          {/* Bank + payout */}
          <Card colors={cardColors}>
            <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
              <View style={[s.row, { alignItems: "center", gap: spacing(6) }]}>
                <Landmark size={scale(14)} color={c.sub} />
                <Text style={[s.label, { color: c.sub }]}>{tl("BANK DETAILS FOR PAYOUTS")}</Text>
              </View>
              {!bankOpen && (
                <Pressable onPress={() => setBankOpen(true)} hitSlop={10}>
                  <Text style={s.link}>{data.bank ? tl("Change") : tl("Add")}</Text>
                </Pressable>
              )}
            </View>
            {!bankOpen && data.bank && (
              <View>
                <Text style={[Styles.reg14, { color: c.text }]}>
                  {data.bank.bankName} · ****{data.bank.accountNumberEnd}
                </Text>
                <Text style={[s.small, { color: c.sub }]}>{data.bank.accountName}</Text>
              </View>
            )}
            {!bankOpen && !data.bank && <Text style={[s.small, { color: c.sub }]}>{tl("Add your bank account so we can pay you.")}</Text>}
            {bankOpen && (
              <View style={{ gap: spacing(8) }}>
                {[
                  ["bankName", "Bank name", "default", 80],
                  ["accountNumber", "Account number (10 digits)", "number-pad", 10],
                  ["accountName", "Account name", "default", 100],
                ].map(([key, placeholder, keyboard, max]) => (
                  <TextInput
                    key={key as string}
                    value={bank[key as keyof typeof bank]}
                    onChangeText={(v) => setBank((b) => ({ ...b, [key as string]: key === "accountNumber" ? v.replace(/\D/g, "") : v }))}
                    placeholder={tl(placeholder as string)}
                    placeholderTextColor={c.placeholder}
                    keyboardType={keyboard as any}
                    maxLength={max as number}
                    style={[s.input, { backgroundColor: c.input, borderColor: c.border, color: c.text }]}
                  />
                ))}
                <View style={[s.row, { alignItems: "center" }]}>
                  <Pressable style={[s.btn, { flex: 1, opacity: busy === "bank" ? 0.6 : 1 }]} onPress={saveBank} disabled={busy === "bank"}>
                    <Text style={s.btnText}>{busy === "bank" ? tl("Saving…") : tl("Save bank details")}</Text>
                  </Pressable>
                  <Pressable onPress={() => setBankOpen(false)} hitSlop={10}>
                    <Text style={s.link}>{tl("Cancel")}</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {openPayout ? (
              <Text style={[s.note, { color: c.text }]}>
                {tl("Payout of")} {naira(openPayout.amount)}: {tl(PAYOUT_LABEL[openPayout.status])}. {tl("We'll let you know when it's sent.")}
              </Text>
            ) : (
              <Pressable
                style={[s.btn, { opacity: !data.canRequestPayout || !data.bank || busy === "payout" ? 0.45 : 1 }]}
                onPress={requestPayout}
                disabled={!data.canRequestPayout || !data.bank || busy === "payout"}
              >
                <Text style={s.btnText}>
                  {busy === "payout" ? tl("Requesting…") : `${tl("Request payout")}${data.money.available >= data.minPayout ? ` ${naira(data.money.available)}` : ""}`}
                </Text>
              </Pressable>
            )}
          </Card>

          {/* Referrals */}
          <Card colors={cardColors}>
            <Text style={[s.label, { color: c.sub }]}>{tl("YOUR REFERRALS")}</Text>
            {!data.referrals.length ? (
              <Text style={[s.small, { color: c.sub }]}>{tl("No one has signed up with your code yet. Share it to get started!")}</Text>
            ) : (
              data.referrals.map((r) => (
                <View key={r.id} style={[s.listRow, { borderColor: c.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Styles.reg14, { color: c.text, fontFamily: "semibold" }]}>{r.name}</Text>
                    <Text style={[s.small, { color: c.sub }]}>
                      {tl("Joined")} {day(r.joinedAt)}
                      {r.status === "paid" ? ` · ${planName(r.plan)}` : ""}
                    </Text>
                  </View>
                  <Text style={[s.pill, pillColor(r.status === "paid" ? r.rewardStatus : r.status === "first_payment" ? "pending" : r.status)]}>
                    {r.status === "paid"
                      ? `${naira(r.reward)} · ${tl(REWARD_LABEL[r.rewardStatus] || r.rewardStatus)}`
                      : r.status === "first_payment"
                        ? tl("Paid 1 of 2 months")
                        : r.status === "registered"
                        ? tl("Not subscribed yet")
                        : tl("Not eligible")}
                  </Text>
                </View>
              ))
            )}
          </Card>

          {/* Payout history */}
          {data.payouts.length > 0 && (
            <Card colors={cardColors}>
              <Text style={[s.label, { color: c.sub }]}>{tl("PAYOUT HISTORY")}</Text>
              {data.payouts.map((p) => (
                <View key={p.id} style={[s.listRow, { borderColor: c.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Styles.reg14, { color: c.text, fontFamily: "semibold" }]}>{naira(p.amount)}</Text>
                    <Text style={[s.small, { color: c.sub }]}>
                      {tl("Requested")} {day(p.requestedAt)}
                      {p.paidAt ? ` · ${tl("paid")} ${day(p.paidAt)}` : ""}
                      {p.reference ? ` · ${tl("ref")} ${p.reference}` : ""}
                      {p.rejectReason ? ` · ${p.rejectReason}` : ""}
                    </Text>
                  </View>
                  <Text style={[s.pill, pillColor(p.status)]}>{tl(PAYOUT_LABEL[p.status])}</Text>
                </View>
              ))}
            </Card>
          )}

          <Text style={[s.small, { color: c.sub }]}>
            {tl("Rules: rewards are for new FashionTally customers only, once per customer, after they pay for two months in a row (or one year). Renewals, refunds and self-referrals don't count. Payouts are made by bank transfer by the FashionTally team.")}
          </Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const Card = ({ children, colors }: { children: React.ReactNode; colors: { backgroundColor: string; borderColor: string } }) => (
  <View style={[s.card, colors]}>{children}</View>
);

const pillColor = (status: string) => {
  if (["pending", "review", "requested", "approved"].includes(status)) return { backgroundColor: "#fef3c7", color: "#92400e" };
  if (status === "eligible") return { backgroundColor: "#dbeafe", color: "#1e40af" };
  if (status === "paid") return { backgroundColor: "#dcfce7", color: "#166534" };
  if (["reversed", "rejected", "not_eligible"].includes(status)) return { backgroundColor: "#fee2e2", color: "#991b1b" };
  return { backgroundColor: "rgba(148,163,184,0.2)", color: "#64748b" };
};

export default ReferEarnScreen;

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: spacing(8), paddingHorizontal: 16, paddingVertical: spacing(6) },
  back: { width: 32, aspectRatio: 1, justifyContent: "center", alignItems: "center" },
  reg24: { fontFamily: "regular", fontSize: scaleFontSize(24), lineHeight: 32 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  hero: { borderRadius: 16, padding: spacing(16), backgroundColor: Colors.primaryDark, gap: spacing(6) },
  heroTitle: { color: "white", fontFamily: "semibold", fontSize: scaleFontSize(18), lineHeight: 24 },
  heroSub: { color: "rgba(255,255,255,0.9)", fontFamily: "regular", fontSize: scaleFontSize(13), lineHeight: 18 },
  rewards: { flexDirection: "row", gap: spacing(8), marginTop: spacing(6) },
  rewardBox: { flex: 1, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 10, paddingVertical: spacing(8), alignItems: "center" },
  rewardAmount: { color: "white", fontFamily: "bold", fontSize: scaleFontSize(16) },
  rewardPlan: { color: "rgba(255,255,255,0.9)", fontFamily: "regular", fontSize: scaleFontSize(12) },
  card: { borderWidth: 1, borderRadius: 14, padding: spacing(14), gap: spacing(10) },
  label: { fontFamily: "semibold", fontSize: scaleFontSize(11), letterSpacing: 0.5 },
  code: { fontFamily: "bold", fontSize: scaleFontSize(26), letterSpacing: 1.5 },
  small: { fontFamily: "regular", fontSize: scaleFontSize(12.5), lineHeight: 18 },
  row: { flexDirection: "row", gap: spacing(10) },
  btn: { flexDirection: "row", gap: spacing(6), alignItems: "center", justifyContent: "center", backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: spacing(12), paddingHorizontal: spacing(14) },
  btnWa: { backgroundColor: "#25D366" },
  btnText: { color: "white", fontFamily: "semibold", fontSize: scaleFontSize(14) },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing(10) },
  stat: { width: "48%", flexGrow: 1, borderWidth: 1, borderRadius: 12, padding: spacing(12) },
  statNum: { fontFamily: "bold", fontSize: scaleFontSize(20) },
  big: { fontFamily: "bold", fontSize: scaleFontSize(24) },
  meter: { height: 6, borderRadius: 999, overflow: "hidden" },
  meterFill: { height: "100%", backgroundColor: Colors.primary, borderRadius: 999 },
  moneyRow: { flexDirection: "row", justifyContent: "space-between" },
  link: { color: Colors.primary, fontFamily: "semibold", fontSize: scaleFontSize(13) },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing(12), paddingVertical: spacing(10), fontFamily: "regular", fontSize: scaleFontSize(14) },
  note: { fontFamily: "regular", fontSize: scaleFontSize(13), lineHeight: 19, padding: spacing(10), borderRadius: 10, backgroundColor: "rgba(22,152,141,0.1)" },
  noteError: { backgroundColor: "rgba(239,68,68,0.1)", color: "#b91c1c" },
  listRow: { flexDirection: "row", alignItems: "center", gap: spacing(10), paddingVertical: spacing(8), borderTopWidth: StyleSheet.hairlineWidth },
  pill: { fontFamily: "semibold", fontSize: scaleFontSize(11), paddingHorizontal: spacing(8), paddingVertical: spacing(3), borderRadius: 999, overflow: "hidden" },
});
