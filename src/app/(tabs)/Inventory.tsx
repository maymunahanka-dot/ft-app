import MoneyAmount from "@/src/components/shared/MoneyAmount";
import ImportFab from "@/src/components/shared/ImportFab";
import GlassCard from "@/src/components/dashboard/boxes/GlassBox";
import { HapticTab } from "@/src/components/haptic-tab";
import CategoryList from "@/src/components/inventory/CategoryList";
import StockItem from "@/src/components/inventory/Item";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import SortByButton, { useSavedSort } from "@/src/components/shared/SortByButton";
import { useInventoryStore } from "@/src/stores/inventorySlice";
import { sortItems } from "@/src/utils/sortBy";
import { useUserStore } from "@/src/stores/userSlice";
import { storedUnitPrice } from "@/src/types/inventory";
import {
  scale,
  scaleFontSize,
  spacing,
} from "@/src/utils/random";
import { router, useNavigation } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  BanknoteArrowUp,
  Menu,
  Plus,
  Search,
  TrendingDown,
  TriangleAlert,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, ImageBackground, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

const CARD_GAP = spacing(8);
const HEADER_SCROLL_DISTANCE = 100;

// ─── Summary boxes ──────────────────────────────────────────────────────────
const RowBoxes = () => {
  const { t } = useTranslation();
  const stocks = useInventoryStore((state) => state.stocks);
  const lowStock = stocks.filter((s) => s.status === "low-stock").length;
  const outOfStock = stocks.filter((s) => s.status === "out-of-stock").length;
  const inventoryValue = stocks.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * storedUnitPrice(item),
    0,
  );

  return (
    <View style={styles.row}>
      <GlassCard style={styles.box}>
        <View style={[styles.cardInner]}>
          <View style={styles.startRow}>
            <BanknoteArrowUp size={scale(13)} color={"white"} />
            <Text style={[Styles.med12, { color: "white", lineHeight: 16 }]}>{t("inventory.stockValue")}</Text>
          </View>
          <MoneyAmount
            amount={inventoryValue}
            color="white"
            secondaryColor="rgba(255,255,255,0.8)"
            primarySize={scaleFontSize(20)}
          />
        </View>
      </GlassCard>

      <GlassCard style={styles.box}>
        <View style={styles.cardInner}>
          <View style={styles.startRow}>
            <TriangleAlert size={scale(13)} color={"white"} />
            <Text style={[Styles.med12, { color: "white", lineHeight: 16 }]}>{t("inventory.lowStock")}</Text>
          </View>
          <Text style={styles.sm18}>{lowStock}</Text>
        </View>
      </GlassCard>

      <GlassCard style={styles.box}>
        <View style={styles.cardInner}>
          <View style={styles.startRow}>
            <TrendingDown size={scale(13)} color={"white"} />
            <Text style={[Styles.med12, { color: "white", lineHeight: 16 }]}>{t("inventory.outOfStock")}</Text>
          </View>
          <Text style={styles.sm18}>{outOfStock}</Text>
        </View>
      </GlassCard>
    </View>
  );
};

// ─── Main screen ─────────────────────────────────────────────────────────────
const InventoryScreen = () => {
  const { t } = useTranslation();
  const [searchValue, setSearchValue] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useSavedSort("ft.sort.inventory");

  const { isDark } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const navigation = useNavigation();

  const bg = isDark ? "#0f0f0f" : "white";
  const searchBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(249, 250, 251, 1)";
  const headerSolidColor = isDark ? "#0f0f0f" : "white";
  const themeIconColor = isDark ? Colors.text.white : Colors.text.black;
  const searchBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(229, 231, 235, 1)";
  const searchIconColor = isDark ? "rgba(120,120,120,1)" : "rgba(153, 161, 175, 1)";
  const searchTextColor = isDark ? Colors.text.white : Colors.black;
  const countTextColor = isDark ? "rgba(200,200,200,1)" : "black";

  const user = useUserStore((state) => state.user);
  const loading = useInventoryStore((state) => state.loading);
  const stocks = useInventoryStore((state) => state.stocks);
  const fetchStocks = useInventoryStore((state) => state.getInventoryByTailor);

  const fetchData = useCallback(async () => {
    await fetchStocks("");
  }, [fetchStocks]);

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const filteredStocks = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    const base = stocks.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" || item.category === selectedCategory;
      if (!q) return matchesCategory;
      const supplierText = [
        item.supplierName,
        item.supplier,
        ...(item.suppliers ?? []).flatMap((entry) => [entry.name, entry.contact]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return matchesCategory && ((item.name || "").toLowerCase().includes(q) || supplierText.includes(q));
    });
    return sortItems(base, sortBy, {
      name: (item) => item?.name || "",
      createdAt: (item) => item?.createdAt,
      number: (item) =>
        sortBy === "quantity"
          ? Number(item?.quantity) || 0
          : Number((item as { price?: number }).price ?? item?.sellingPricePerUnit ?? item?.costPerUnit) || 0,
    });
  }, [stocks, searchValue, selectedCategory, sortBy]);

  const scrollY = useRef(new Animated.Value(0)).current;

  const whiteIconOpacity = scrollY.interpolate({ inputRange: [0, HEADER_SCROLL_DISTANCE], outputRange: [1, 0], extrapolate: "clamp" });
  const themeIconOpacity = scrollY.interpolate({ inputRange: [0, HEADER_SCROLL_DISTANCE], outputRange: [0, 1], extrapolate: "clamp" });
  const headerIconColor = scrollY.interpolate({ inputRange: [0, HEADER_SCROLL_DISTANCE], outputRange: ["rgba(255,255,255,1)", isDark ? "rgba(238,238,238,1)" : "rgba(17,24,39,1)"], extrapolate: "clamp" });

  const headerBgOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_SCROLL_DISTANCE],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const titleOpacity = scrollY.interpolate({
    inputRange: [HEADER_SCROLL_DISTANCE * 0.5, HEADER_SCROLL_DISTANCE],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const HEADER_HEIGHT = top + spacing(56);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.primary }}>
      <StatusBar style="light" />

      {/* ── Single scrollable layer — bg image scrolls with content ── */}
      <Animated.ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="interactive"
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={fetchData}
            tintColor={Colors.primary}
            progressViewOffset={HEADER_HEIGHT}
          />
        }
      >
        {/* Background image hero — scrolls away with the page */}
        <ImageBackground
          source={require("@/assets/images/screen_bg.png")}
          style={[styles.heroBg, { paddingTop: top + spacing(56), }]}
              resizeMode="cover"
        >
          <View
            style={{
              flex: 1,
              paddingHorizontal: 16,
              paddingBottom: spacing(24),
              gap: spacing(16),
            }}
          >
            <View style={{ gap: spacing(4) }}>
              <Text style={styles.heroTitle}>{t("inventory.title")}</Text>
              <Text style={[Styles.reg14, { color: "rgba(255,255,255,0.8)", lineHeight: 18 }]}>
                {t("inventory.subtitle")}
              </Text>
            </View>
            <RowBoxes />
          </View>
        </ImageBackground>

        {/* White/dark card slides up over the bg image */}
        <View style={[styles.content, { backgroundColor: bg }]}>
          <View
            style={{
              gap: spacing(16),
              paddingVertical: spacing(26),
              paddingBottom: bottom + 100,
            }}
          >
            {/* Search */}
            <View style={styles.searchRow}>
              <View
                style={[
                  styles.searchContainer,
                  styles.startRow,
                  { flex: 1, gap: spacing(12), backgroundColor: searchBg, borderColor: searchBorder },
                ]}
              >
                <Search size={scale(20)} color={searchIconColor} strokeWidth={2} />
                <TextInput
                  value={searchValue}
                  onChangeText={setSearchValue}
                  placeholder={t("inventory.search")}
                  placeholderTextColor={isDark ? "rgba(120,120,120,1)" : Colors.grey}
                  style={[styles.input, { color: searchTextColor }]}
                />
              </View>
              <SortByButton
                value={sortBy}
                onChange={setSortBy}
                borderColor={searchBorder}
                options={[
                  { value: "newest", label: t("sort.newest") },
                  { value: "oldest", label: t("sort.oldest") },
                  { value: "name-asc", label: t("sort.nameAsc") },
                  { value: "name-desc", label: t("sort.nameDesc") },
                  { value: "quantity", label: t("sort.quantity") },
                  { value: "price", label: t("sort.price") },
                ]}
              />
            </View>

            {/* Categories */}
            <View style={{ height: 48 }}>
              <CategoryList
                onSelect={(category) => setSelectedCategory(category)}
                selectedCategory={selectedCategory}
              />
            </View>

            {/* List header */}
            <Text style={[Styles.reg16, { color: countTextColor }]}>
              {t("inventory.items", { count: stocks.length })}
            </Text>

            {/* Items */}
            {loading && stocks.length === 0 ? (
              <View style={styles.emptyContainer}>
                <ActivityIndicator size={"small"} color={Colors.primary} />
              </View>
            ) : filteredStocks.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={[Styles.med12, { color: isDark ? "rgba(160,160,160,1)" : Colors.text.gray }]}>
                  {t("inventory.empty")}
                </Text>
              </View>
            ) : (
              <View style={{ gap: spacing(16) }}>
                {filteredStocks.map((item) => (
                  <StockItem key={item.id} item={item} />
                ))}
              </View>
            )}
          </View>
        </View>
      </Animated.ScrollView>

      {/* ── Fixed overlay header background (transparent → theme color) ── */}
      <Animated.View
        style={[
          styles.overlayHeader,
          { height: HEADER_HEIGHT, backgroundColor: headerSolidColor, opacity: headerBgOpacity },
        ]}
        pointerEvents="none"
      />

      {/* ── Fixed header icons + fading title ── */}
      <View
        style={[styles.overlayHeader, { height: HEADER_HEIGHT, paddingTop: top }]}
        pointerEvents="box-none"
      >
        <View style={styles.headerRow}>
          <HapticTab hitSlop={20} onPress={() => (navigation as any).toggleDrawer()}>
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: whiteIconOpacity }]}>
              <Menu size={scale(24)} color="white" />
            </Animated.View>
            <Animated.View style={{ opacity: themeIconOpacity }}>
              <Menu size={scale(24)} color={themeIconColor} />
            </Animated.View>
          </HapticTab>

          <Animated.Text style={[styles.headerTitle, { opacity: titleOpacity, color: headerIconColor }]}>
            {t("inventory.title")}
          </Animated.Text>

          <View style={{ width: scale(24) }} />
        </View>
      </View>

      {/* Import from CSV / Excel, above the + button */}
      <ImportFab type="inventory" bottom={bottom + spacing(24) + 56 + 12} right={spacing(20) + 6} />

      {/* ── Floating action button ── */}
      <TouchableOpacity
        style={[styles.fab, { bottom: bottom + spacing(24) }]}
        onPress={() => router.push("/protected/form/create-stock")}
        activeOpacity={0.85}
      >
        <Plus size={scale(24)} color="white" />
      </TouchableOpacity>
    </View>
  );
};

export default InventoryScreen;

const styles = StyleSheet.create({
  heroBg: {
    paddingBottom: spacing(0),
  },
  heroTitle: {
    fontFamily: "semibold",
    fontSize: scaleFontSize(28),
    lineHeight: 34,
    color: "white",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: CARD_GAP,
   marginBottom: 30,
  },
  box: {
    flex: 1,
    height: 100,
  },
  cardInner: {
    flex: 1,
    padding: spacing(12),
    justifyContent: "space-between",
  },
  startRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: spacing(4),
  },
  sm18: {
    fontFamily: "semibold",
    fontSize: scaleFontSize(20),
    lineHeight: 28,
    color: "white",
    textAlign: "center",
  },
  overlayHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    justifyContent: "flex-end",
    paddingBottom: spacing(10),
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    fontFamily: "semibold",
    fontSize: scaleFontSize(18),
    color: "white",
  },
  content: {
    borderTopRightRadius: 30,
    borderTopLeftRadius: 30,
    paddingHorizontal: spacing(16),
    height:'100%',
    marginTop: -30
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(8),
  },
  searchContainer: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: spacing(4),
    paddingHorizontal: spacing(16),
  },
  input: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: spacing(40),
  },
  fab: {
    position: "absolute",
    right: spacing(20),
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
});
