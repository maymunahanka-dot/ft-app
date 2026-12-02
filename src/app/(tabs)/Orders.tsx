import BurgerIcon from "@/src/components/drawer/BurgerIcon";
import ImportFab from "@/src/components/shared/ImportFab";
import OrderItem from "@/src/components/orders/OrderItem";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { useOrderStore } from "@/src/stores/orderSlice";
import { useUserStore } from "@/src/stores/userSlice";
import { Order } from "@/src/types/Order";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import SortByButton, { useSavedSort } from "@/src/components/shared/SortByButton";
import { sortItems } from "@/src/utils/sortBy";
import { Plus, Search } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";

const OrdersScreen = () => {
  const { t: tx } = useTranslation();
  const { bottom, top } = useSafeAreaInsets();
  const { isDark } = useTheme();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : Colors.text.black;
  const searchBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(249, 250, 251, 1)";
  const searchBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(229, 231, 235, 1)";
  const searchIconColor = isDark ? "rgba(120,120,120,1)" : "rgba(153, 161, 175, 1)";
  const placeholderColor = isDark ? "rgba(120,120,120,1)" : Colors.grey;

  const [searchValue, setSearchValue] = useState("");
  const [sortBy, setSortBy] = useSavedSort("ft.sort.orders");

  const user = useUserStore((state) => state.user);
  const loading = useOrderStore((state) => state.loading);
  const orders = useOrderStore((state) => state.orders);
  const fetchOrders = useOrderStore((state) => state.getOrdersByTailor);

  useEffect(() => {
    if (user) fetchOrders("");
  }, [user]);

  const filteredListData = useMemo(() => {
    const base = searchValue.trim()
      ? orders.filter((c: Order) => {
          const q = searchValue.toLowerCase();
          return (
            String(c?.name ?? "").toLowerCase().includes(q) ||
            String(c?.garmentDescription ?? "").toLowerCase().includes(q) ||
            String(c?.garmentType ?? "").toLowerCase().includes(q) ||
            String(c?.clientName ?? "").toLowerCase().includes(q)
          );
        })
      : orders;
    return sortItems(base, sortBy, {
      name: (item) => item?.name || item?.clientName || "",
      createdAt: (item) => item?.createdAt,
      number: (item) => Number(item?.price) || 0,
    });
  }, [searchValue, orders, sortBy]);

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: top }]}>
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* header */}
      <View style={[styles.headerArea, { backgroundColor: bg }]}>
        <BurgerIcon
          title={tx("auto.orders_cded")}
          iconColor={isDark ? "white" : undefined}
          textStyle={{
            fontFamily: "medium",
            fontSize: scaleFontSize(24),
            lineHeight: 30,
            color: textColor,
          }}
          viewStyle={{}}
        />

        <View style={styles.searchRow}>
          <View style={[styles.searchContainer, { backgroundColor: searchBg, borderColor: searchBorder, flex: 1 }]}>
            <Search size={scale(16)} color={searchIconColor} strokeWidth={2} />
            <TextInput
              value={searchValue}
              onChangeText={setSearchValue}
              placeholder={tx("auto.searchOrders_3c15")}
              placeholderTextColor={placeholderColor}
              style={[styles.input, { color: textColor }]}
            />
          </View>
          <SortByButton
            value={sortBy}
            onChange={setSortBy}
            borderColor={searchBorder}
            options={[
              { value: "newest", label: "Newest" },
              { value: "oldest", label: "Oldest" },
              { value: "name-asc", label: "Name (A–Z)" },
              { value: "name-desc", label: "Name (Z–A)" },
              { value: "price", label: "Price" },
            ]}
          />
        </View>
      </View>

      <FlatList
        data={filteredListData}
        keyExtractor={(item, index) => item.id + index.toString()}
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          gap: spacing(16),
          paddingHorizontal: spacing(16),
          paddingTop: spacing(16),
          paddingBottom: bottom + 80,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => fetchOrders("")}
            tintColor={Colors.primary}
          />
        }
        renderItem={({ item }) => <OrderItem order={item} />}
        ListEmptyComponent={() => (
          <View style={styles.centered}>
            <Text style={[Styles.med12, { color: isDark ? "rgba(160,160,160,1)" : Colors.text.gray }]}>
              {loading ? "" : tx("auto.noOrderFound_ec27")}
            </Text>
          </View>
        )}
      />

      {/* Import from CSV / Excel, above the + button */}
      <ImportFab type="orders" bottom={bottom + 20 + 48 + 12} />

      <Pressable
        style={[styles.floatingBtn, { bottom: bottom + 20 }]}
        onPress={() => router.push("/protected/form/create-order")}
      >
        <Plus size={scale(20)} color="white" />
      </Pressable>
    </View>
  );
};

export default OrdersScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerArea: {
    paddingHorizontal: spacing(16),
    paddingTop: spacing(12),
    paddingBottom: spacing(4),
    gap: spacing(12),
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(8),
  },
  searchContainer: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(10),
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: spacing(0),
    paddingHorizontal: spacing(14),
  },
  input: {
    flex: 1,
    fontFamily: "regular",
    fontSize: scaleFontSize(14),
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: spacing(60),
  },
  floatingBtn: {
    width: 48,
    aspectRatio: 1,
    borderRadius: 100,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    position: "absolute",
    right: 16,
    elevation: 4,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
});
