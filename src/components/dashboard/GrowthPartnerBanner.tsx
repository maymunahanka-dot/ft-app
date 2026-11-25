import { tl } from "@/src/i18n";
import { apiFetch } from "@/src/lib/apiClient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { ArrowRight, Gift, Share2, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ImageBackground, Pressable, Share, StyleSheet, Text, View } from "react-native";

/**
 * Dashboard home: Growth Partner (Refer & Earn) card with the user's code, same idea as the
 * website's dashboard banner. The X hides it on this phone. Tapping opens More → Growth Partner.
 */
const HIDE_KEY = "ft.referralBanner.hidden";
const DEFAULT_REWARDS: Record<string, number> = { STARTER: 1000, GROWTH: 2000, PROFESSIONAL: 3000 };
const PLANS = ["STARTER", "GROWTH", "PROFESSIONAL"] as const;
const naira = (n: number) => `₦${Number(n || 0).toLocaleString("en-NG")}`;

type Info = { enabled: boolean; code: string; link: string; rewards: Record<string, number> };

const GrowthPartnerBanner = () => {
  const [hidden, setHidden] = useState<boolean | null>(null); // null until storage is read
  const [info, setInfo] = useState<Info | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(HIDE_KEY)
      .then((v) => setHidden(v === "1"))
      .catch(() => setHidden(false));
  }, []);

  useEffect(() => {
    if (hidden !== false) return undefined;
    let alive = true;
    apiFetch<{ data: Info }>("/referral/me")
      .then((res) => alive && res?.data && setInfo(res.data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [hidden]);

  if (hidden !== false || info?.enabled === false) return null;

  const rewards = info?.rewards || DEFAULT_REWARDS;
  const top = Math.max(...PLANS.map((p) => Number(rewards[p]) || 0));
  const open = () => router.push("/protected/more/refer-earn" as any);

  const hide = () => {
    setHidden(true);
    AsyncStorage.setItem(HIDE_KEY, "1").catch(() => {});
  };

  const shareCode = () => {
    if (!info?.code) return open();
    Share.share({
      message: `${tl("Join me on FashionTally, the app I use to run my fashion business. Sign up with my code")} ${info.code}: ${info.link}`,
    }).catch(() => {});
  };

  return (
    <ImageBackground
      source={require("@/assets/images/screen_bg.png")}
      style={s.card}
      imageStyle={s.cardImage}
      resizeMode="cover"
    >
      {/* teal wash so the text stays readable on the pattern */}
      <View style={s.wash} pointerEvents="none" />

      <View style={s.top}>
        <View style={s.badge}>
          <Gift size={16} color="#0b5d55" strokeWidth={2} />
        </View>
        <View style={{ flex: 1, paddingRight: 22 }}>
          <View style={s.tagRow}>
            <Text style={s.tag}>{tl("GROWTH PARTNER")}</Text>
            <Text style={s.tagSub}>{tl("Refer & Earn")}</Text>
          </View>
          <Text style={s.title}>
            {tl("Earn up to")} <Text style={s.titleAmount}>{naira(top)}</Text> {tl("for every designer you bring")}
          </Text>
          <View style={s.chips}>
            {PLANS.map((p) => (
              <Text key={p} style={s.chip}>
                <Text style={s.chipBold}>{naira(rewards[p])}</Text> {tl(p.charAt(0) + p.slice(1).toLowerCase())}
              </Text>
            ))}
          </View>
        </View>
      </View>

      <View style={s.actions}>
        {info?.code ? (
          <Pressable style={s.code} onPress={shareCode} accessibilityRole="button" accessibilityLabel={tl("Share your code")}>
            <Text style={s.codeText}>{info.code}</Text>
            <Share2 size={13} color="#fff" />
          </Pressable>
        ) : null}
        <Pressable style={s.cta} onPress={open} accessibilityRole="button">
          <Text style={s.ctaText}>{info?.code ? tl("Share & track") : tl("Get my code")}</Text>
          <ArrowRight size={13} color="#0b5d55" />
        </Pressable>
      </View>

      <Pressable style={s.close} onPress={hide} hitSlop={10} accessibilityRole="button" accessibilityLabel={tl("Hide")}>
        <X size={12} color="#fff" />
      </Pressable>
    </ImageBackground>
  );
};

export default GrowthPartnerBanner;

const s = StyleSheet.create({
  card: {
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#16988d",
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 12,
    gap: 8,
    marginBottom: 16,
  },
  cardImage: { borderRadius: 14 },
  wash: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(8, 74, 68, 0.72)" },
  top: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: "#e6faf7",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-6deg" }],
  },
  tagRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  tag: {
    fontSize: 8.5,
    fontWeight: "700",
    letterSpacing: 0.7,
    color: "#fff",
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    backgroundColor: "rgba(255,255,255,0.16)",
    overflow: "hidden",
  },
  tagSub: { fontSize: 9, color: "rgba(255,255,255,0.8)" },
  title: { marginTop: 4, fontSize: 13, lineHeight: 17, fontWeight: "700", color: "#fff" },
  titleAmount: { color: "#b9fff4" },
  chips: { flexDirection: "row", gap: 4, marginTop: 5, flexWrap: "wrap" },
  chip: {
    fontSize: 9.5,
    color: "rgba(255,255,255,0.9)",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.22)",
    overflow: "hidden",
  },
  chipBold: { fontWeight: "700", color: "#fff" },
  actions: { flexDirection: "row", gap: 6 },
  code: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.55)",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  codeText: { color: "#fff", fontWeight: "700", fontSize: 11.5, letterSpacing: 0.6, fontFamily: "monospace" },
  cta: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#fff",
  },
  ctaText: { color: "#0b5d55", fontWeight: "700", fontSize: 11.5 },
  close: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
  },
});
