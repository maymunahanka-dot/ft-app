import { HapticTab } from "@/src/components/haptic-tab";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { tl } from "@/src/i18n";
import { apiFetch } from "@/src/lib/apiClient";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft, ExternalLink, Eye, MapPin, MessageCircle, MoreVertical, Plus, Recycle } from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * More → Fashion Refab: the business's own leftover-fabric listings (backend /api/refab/mine).
 * Same data as the website's dashboard tab; listings show on the public /refab page.
 */

export type RefabListing = {
  id: string;
  title: string;
  fabric: string;
  quantity: string;
  colours: string[];
  price: number;
  city: string;
  area: string;
  phone: string;
  pickupOnly: boolean;
  description: string;
  images: string[];
  status: "available" | "reserved" | "sold";
  postedAt: string;
  views?: number;
  enquiries?: number;
};

const PUBLIC_URL = "https://www.fashiontally.com/refab";
const TABS = ["all", "available", "reserved", "sold"] as const;
const STATUS_LABEL: Record<string, string> = { all: "All", available: "Available", reserved: "Reserved", sold: "Sold" };
const STATUS_COLOR: Record<string, { bg: string; fg: string }> = {
  available: { bg: "#dcfce7", fg: "#166534" },
  reserved: { bg: "#fef3c7", fg: "#92400e" },
  sold: { bg: "#e5e7eb", fg: "#374151" },
};

const naira = (n: number) => (n === 0 ? tl("Free") : `₦${Number(n).toLocaleString("en-NG")}`);
const timeAgo = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return tl("Today");
  if (days === 1) return tl("Yesterday");
  return `${days} ${tl("days ago")}`;
};

const RefabScreen = () => {
  const { isDark } = useTheme();
  const [listings, setListings] = useState<RefabListing[] | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  const [refreshing, setRefreshing] = useState(false);

  const c = {
    bg: isDark ? "#0f0f0f" : "white",
    text: isDark ? Colors.text.white : Colors.text.black,
    sub: isDark ? "rgba(160,160,160,1)" : "rgba(54, 65, 83, 1)",
    card: isDark ? "rgba(255,255,255,0.05)" : "rgba(249,250,251,1)",
    border: isDark ? "rgba(255,255,255,0.1)" : Colors.inputBorder,
  };

  const load = useCallback(async () => {
    try {
      setListings((await apiFetch<{ data: RefabListing[] }>("/refab/mine")).data ?? []);
      setError("");
    } catch (e: any) {
      setError(e?.message || tl("Couldn't load your listings."));
    }
  }, []);

  // Reload whenever the screen comes back into view (e.g. after posting or editing)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: 0, available: 0, reserved: 0, sold: 0 };
    (listings || []).forEach((l) => {
      out.all += 1;
      out[l.status] += 1;
    });
    return out;
  }, [listings]);
  const totals = useMemo(
    () => ({
      views: (listings || []).reduce((s, l) => s + (l.views || 0), 0),
      enquiries: (listings || []).reduce((s, l) => s + (l.enquiries || 0), 0),
    }),
    [listings],
  );
  const shown = (listings || []).filter((l) => tab === "all" || l.status === tab);

  const setStatus = async (item: RefabListing, status: RefabListing["status"]) => {
    const before = listings;
    setListings((prev) => prev?.map((l) => (l.id === item.id ? { ...l, status } : l)) ?? prev);
    try {
      await apiFetch(`/refab/${item.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
    } catch (e: any) {
      setListings(before);
      Alert.alert(tl("Fashion Refab"), e?.message || tl("Could not update the listing."));
    }
  };

  const remove = (item: RefabListing) =>
    Alert.alert(tl("Delete listing"), tl("Delete this listing? Buyers will no longer see it."), [
      { text: tl("Cancel"), style: "cancel" },
      {
        text: tl("Delete"),
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/refab/${item.id}`, { method: "DELETE" });
            setListings((prev) => prev?.filter((l) => l.id !== item.id) ?? prev);
          } catch (e: any) {
            Alert.alert(tl("Fashion Refab"), e?.message || tl("Could not delete the listing."));
          }
        },
      },
    ]);

  const openActions = (item: RefabListing) =>
    Alert.alert(item.title, undefined, [
      ...(["available", "reserved", "sold"] as const)
        .filter((s) => s !== item.status)
        .map((s) => ({ text: `${tl("Mark as")} ${tl(STATUS_LABEL[s]).toLowerCase()}`, onPress: () => setStatus(item, s) })),
      { text: tl("Edit"), onPress: () => router.push({ pathname: "/protected/more/refab-form", params: { id: item.id } } as any) },
      { text: tl("Delete"), style: "destructive", onPress: () => remove(item) },
      { text: tl("Cancel"), style: "cancel" },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top"]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={s.header}>
        <HapticTab style={s.back} onPress={() => router.replace("/(tabs)/More")}>
          <ChevronLeft size={scale(20)} color={c.sub} strokeWidth={1.5} />
        </HapticTab>
        <View style={{ gap: spacing(4), flex: 1 }}>
          <Text style={[s.reg24, { color: c.text }]}>{tl("Fashion Refab")}</Text>
          <Text style={[Styles.reg14, { color: c.sub }]}>{tl("Sell or give away your leftover fabric")}</Text>
        </View>
      </View>

      {!listings ? (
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
          contentContainerStyle={{ padding: 16, paddingBottom: spacing(110), gap: spacing(14) }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
              tintColor={Colors.primary}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* numbers */}
          <View style={s.grid}>
            {[
              [counts.available + counts.reserved, "Live listings"],
              [counts.sold, "Sold / given away"],
              [totals.views, "Views"],
              [totals.enquiries, "Enquiries"],
            ].map(([n, label]) => (
              <View key={label as string} style={[s.stat, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={[s.statNum, { color: c.text }]}>{n as number}</Text>
                <Text style={[s.small, { color: c.sub }]}>{tl(label as string)}</Text>
              </View>
            ))}
          </View>

          <Pressable style={s.linkRow} onPress={() => Linking.openURL(PUBLIC_URL)}>
            <ExternalLink size={scale(15)} color={Colors.primary} />
            <Text style={s.link}>{tl("View the public Fashion Refab page")}</Text>
          </Pressable>

          {/* tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing(8) }}>
            {TABS.map((t) => {
              const on = tab === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setTab(t)}
                  style={[s.tab, { borderColor: on ? Colors.primary : c.border, backgroundColor: on ? Colors.primary : "transparent" }]}
                >
                  <Text style={[s.tabText, { color: on ? "white" : c.sub }]}>
                    {tl(STATUS_LABEL[t])} {counts[t]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* listings */}
          {!listings.length ? (
            <View style={[s.empty, { borderColor: c.border }]}>
              <Recycle size={scale(30)} color={Colors.primary} />
              <Text style={[s.emptyTitle, { color: c.text }]}>{tl("Got leftover fabric?")}</Text>
              <Text style={[s.small, { color: c.sub, textAlign: "center" }]}>
                {tl("Post your offcuts and leftover fabric. Other designers, students and crafters near you can buy them or collect them for free.")}
              </Text>
            </View>
          ) : !shown.length ? (
            <Text style={[s.small, { color: c.sub, textAlign: "center", paddingVertical: spacing(20) }]}>{tl("No listings here.")}</Text>
          ) : (
            shown.map((item) => {
              const sc = STATUS_COLOR[item.status];
              return (
                <Pressable
                  key={item.id}
                  onPress={() => router.push({ pathname: "/protected/more/refab-form", params: { id: item.id } } as any)}
                  style={[s.card, { backgroundColor: c.card, borderColor: c.border }]}
                >
                  <View>
                    {item.images?.[0] ? (
                      <Image source={{ uri: item.images[0] }} style={[s.photo, item.status === "sold" && { opacity: 0.5 }]} contentFit="cover" />
                    ) : (
                      <View style={[s.photo, { backgroundColor: c.border }]} />
                    )}
                    <Text style={[s.pill, { backgroundColor: sc.bg, color: sc.fg }]}>{tl(STATUS_LABEL[item.status])}</Text>
                    {item.images?.length > 1 && <Text style={s.photoCount}>1/{item.images.length}</Text>}
                  </View>
                  <View style={s.cardBody}>
                    <View style={s.rowBetween}>
                      <Text style={[s.title, { color: c.text }]} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <HapticTab hitSlop={10} onPress={() => openActions(item)} style={s.more}>
                        <MoreVertical size={scale(18)} color={c.sub} />
                      </HapticTab>
                    </View>
                    <Text style={[s.price, { color: item.price === 0 ? Colors.primary : c.text }]}>{naira(item.price)}</Text>
                    <Text style={[s.small, { color: c.sub }]}>
                      {tl(item.fabric)} · {item.quantity}
                    </Text>
                    <View style={s.metaRow}>
                      <MapPin size={scale(12)} color={c.sub} />
                      <Text style={[s.small, { color: c.sub }]} numberOfLines={1}>
                        {item.area}, {item.city} · {timeAgo(item.postedAt)}
                      </Text>
                    </View>
                    <View style={s.metaRow}>
                      <Eye size={scale(12)} color={c.sub} />
                      <Text style={[s.small, { color: c.sub }]}>{item.views || 0}</Text>
                      <MessageCircle size={scale(12)} color={c.sub} style={{ marginLeft: spacing(8) }} />
                      <Text style={[s.small, { color: c.sub }]}>{item.enquiries || 0}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}

      {/* post button */}
      <Pressable style={s.fab} onPress={() => router.push("/protected/more/refab-form" as any)}>
        <Plus size={scale(20)} color="white" />
        <Text style={s.btnText}>{tl("Post a listing")}</Text>
      </Pressable>
    </SafeAreaView>
  );
};

export default RefabScreen;

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: spacing(8), paddingHorizontal: 16, paddingVertical: spacing(6) },
  back: { width: 32, aspectRatio: 1, justifyContent: "center", alignItems: "center" },
  reg24: { fontFamily: "regular", fontSize: scaleFontSize(24), lineHeight: 32 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing(10) },
  stat: { width: "48%", flexGrow: 1, borderWidth: 1, borderRadius: 12, padding: spacing(12) },
  statNum: { fontFamily: "bold", fontSize: scaleFontSize(20) },
  small: { fontFamily: "regular", fontSize: scaleFontSize(12.5), lineHeight: 18 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: spacing(6) },
  link: { color: Colors.primary, fontFamily: "semibold", fontSize: scaleFontSize(13) },
  tab: { borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing(14), paddingVertical: spacing(7) },
  tabText: { fontFamily: "medium", fontSize: scaleFontSize(13) },
  empty: { borderWidth: 1, borderStyle: "dashed", borderRadius: 16, padding: spacing(24), alignItems: "center", gap: spacing(8) },
  emptyTitle: { fontFamily: "semibold", fontSize: scaleFontSize(16) },
  card: { borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  photo: { width: "100%", aspectRatio: 16 / 10 },
  pill: { position: "absolute", top: 10, left: 10, fontFamily: "semibold", fontSize: scaleFontSize(11), paddingHorizontal: spacing(9), paddingVertical: spacing(3), borderRadius: 999, overflow: "hidden" },
  photoCount: { position: "absolute", bottom: 10, right: 10, color: "white", backgroundColor: "rgba(0,0,0,0.6)", fontFamily: "semibold", fontSize: scaleFontSize(11), paddingHorizontal: spacing(8), paddingVertical: spacing(2), borderRadius: 999, overflow: "hidden" },
  cardBody: { padding: spacing(14), gap: spacing(4) },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing(8) },
  title: { flex: 1, fontFamily: "semibold", fontSize: scaleFontSize(15) },
  more: { padding: 2 },
  price: { fontFamily: "bold", fontSize: scaleFontSize(16) },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing(4) },
  btn: { flexDirection: "row", gap: spacing(6), alignItems: "center", justifyContent: "center", backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: spacing(12), paddingHorizontal: spacing(14) },
  btnText: { color: "white", fontFamily: "semibold", fontSize: scaleFontSize(14) },
  fab: {
    position: "absolute",
    right: 16,
    bottom: spacing(28),
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(6),
    backgroundColor: Colors.primary,
    borderRadius: 999,
    paddingVertical: spacing(13),
    paddingHorizontal: spacing(18),
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
