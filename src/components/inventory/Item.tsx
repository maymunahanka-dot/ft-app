import MoneyAmount from "@/src/components/shared/MoneyAmount";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { InventoryItem, storedUnitPrice } from "@/src/types/inventory";
import {
  CapitalizeFirstName,
  scale,
  scaleFontSize,
  spacing,
} from "@/src/utils/random";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Check, Pencil } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";

type Props = {
  item: InventoryItem;
  /** true while choosing several items: a tap ticks the card instead of opening it */
  selecting?: boolean;
  selected?: boolean;
  onToggle?: () => void;
};

const Icons = {
  Fabric: "🧵",
  notion: "📌",
  threads: "🧶",
  accessories: "💎",
  tools: "✂️",
  pattern: "📐",
  trim: "🎀",
} as const;

const StockItem = ({ item, selecting = false, selected = false, onToggle }: Props) => {
  const { t } = useTranslation();
  const { isDark } = useTheme();

  const cardBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(253, 254, 254, 1)";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(74, 85, 101, 1)";
  const textColor = isDark ? Colors.text.white : Colors.text.black;
  const subTextColor = isDark ? "rgba(160,160,160,1)" : "rgba(106, 114, 130, 1)";
  const tagBg = isDark ? "rgba(255,255,255,0.1)" : "rgba(229, 231, 235, 1)";
  const tagText = isDark ? "rgba(200,200,200,1)" : "rgba(106, 114, 130, 1)";
  const boxBg = isDark ? "rgba(22,152,141,0.12)" : "rgba(232, 245, 244, 1)";
  const editBtnColor = isDark ? "rgba(180,180,180,1)" : "rgba(74, 85, 101, 1)";
  const outOfStock = item.status === "out-of-stock";
  const lowStock =
    item.status === "low-stock" ||
    item.status === "out-of-stock" ||
    item.quantity <= (item.minStockLevel ?? 1);
  const alert = outOfStock
    ? t("inventory.outOfStock")
    : lowStock
      ? t("inventory.lowStock")
      : t("inventory.sufficient");

  const bgColor = lowStock
    ? "rgba(254, 249, 194, 1)"
    : "rgba(198, 233, 212, 1)";
  const badgeTextColor = lowStock ? "rgba(166, 95, 0, 1)" : "rgba(21, 177, 83, 0.9)";

  const openItem = () =>
    router.push({ pathname: "/protected/view-inventory/[id]", params: { id: item.id } });
  const editItem = () =>
    router.push({ pathname: "/protected/inventory/[id]", params: { id: item.id } });

  return (
    <Pressable
      // a tap opens the item; press and hold starts choosing several items
      onLongPress={onToggle}
      onPress={selecting ? onToggle : openItem}
      accessibilityRole="button"
      accessibilityState={selecting ? { selected } : undefined}
      style={[styles.container, { backgroundColor: cardBg, borderColor: cardBorder }, selected && styles.selected]}
    >
      <View style={[styles.row, { alignItems: "flex-start" }]}>
        <View style={[styles.startRow, { flex: 1, gap: spacing(12) }]}>
          <LinearGradient
            colors={["rgba(22, 152, 141, 1)", "rgba(13, 107, 98, 1)"]}
            style={styles.iconWrapper}
          >
            <Text
              style={{
                fontFamily: "regular",
                fontSize: scaleFontSize(24),
                lineHeight: 32,
              }}
            >
              {Icons[item.category.toString() as keyof typeof Icons]}
            </Text>
          </LinearGradient>

          {/* flex: 1 makes a long name wrap instead of running under the edit button */}
          <View style={{ flex: 1, gap: spacing(5) }}>
            <Text style={[Styles.reg14, { color: textColor }]}>
              {item.name}
            </Text>
            <View style={[styles.gapRow, { gap: spacing(8) }]}>
              <View style={[styles.typeView, { backgroundColor: tagBg }]}>
                <Text style={[Styles.reg12, { color: tagText }]}>
                  {t(`inventory.categories.${String(item.category || "").toLowerCase()}`, { defaultValue: CapitalizeFirstName(item.category) })}
                </Text>
              </View>
              <Text style={[Styles.reg12, { color: subTextColor }]}>{"•"}</Text>
              <Text style={[Styles.reg12, { color: subTextColor }]}>
                {item.id.slice(0, 6)}
              </Text>
            </View>
            <Text style={[Styles.reg12, { color: subTextColor }]}>
              {item.notes ? item.notes : t("inventory.noNotes")}
            </Text>
          </View>
        </View>

        <View style={[styles.gapRow]}>
          {selecting ? (
            <View style={[styles.tick, { borderColor: selected ? Colors.primary : editBtnColor }, selected && { backgroundColor: Colors.primary }]}>
              {selected && <Check size={14} color="white" strokeWidth={3} />}
            </View>
          ) : (
          <Pressable
            hitSlop={6}
            style={[styles.actionBtn, { backgroundColor: boxBg }]}
            accessibilityRole="button"
            accessibilityLabel={tx("auto.editItem_6ab4")}
            onPress={editItem}
          >
            <Pencil size={scale(15)} color={Colors.primary} />
          </Pressable>
          )}
        </View>
      </View>

      <View style={styles.row}>
        <View style={[styles.col, { justifyContent: "center", alignItems: "center" }]}>
          <Text style={[Styles.reg12, { color: subTextColor }]}>{t("inventory.quantity")}</Text>
          <Text style={[Styles.reg14, { color: textColor }]}>
            {item.quantity} {t(`inventory.units.${item.unit}`, { defaultValue: item.unit ?? "" })}
          </Text>
        </View>

        <View style={[styles.col, { justifyContent: "center", alignItems: "center" }]}>
          <Text style={[Styles.reg12, { color: subTextColor }]}>{t("inventory.pricePerUnit")}</Text>
          <MoneyAmount amount={storedUnitPrice(item)} color={textColor} align="center" />
        </View>

        <View style={[styles.col, { justifyContent: "center", alignItems: "center" }]}>
          <Text style={[Styles.reg12, { color: subTextColor }]}>{t("inventory.alert")}</Text>
          <View
            style={[
              styles.badgeView,
              { backgroundColor: outOfStock ? "rgba(255, 226, 226, 1)" : bgColor },
            ]}
          >
            <Text style={[Styles.reg12, { color: outOfStock ? "rgba(193, 0, 7, 1)" : badgeTextColor }]}>
              {alert}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.box, { backgroundColor: boxBg }]}>
        <View style={styles.row}>
          <Text style={[Styles.reg12, { color: subTextColor }]}>{t("inventory.stockValue")}</Text>
          <MoneyAmount amount={item.quantity * storedUnitPrice(item)} color={Colors.primary} align="end" primarySize={16} />
        </View>
        <View style={styles.row}>
          <Text style={[Styles.reg12, { color: subTextColor }]} numberOfLines={1}>
            {t("inventory.supplier", { name: item.supplierName || item.suppliers?.find((entry) => entry.name)?.name || item.supplier || "N/A" })}
          </Text>
          <Text style={[Styles.reg12, { color: subTextColor }]} numberOfLines={1}>
            {t("inventory.min", { value: `${item.minStockLevel ?? ""} ${t(`inventory.units.${item.unit}`, { defaultValue: item.unit ?? "" })}` })}
          </Text>
        </View>
      </View>
    </Pressable>
  );
};

export default StockItem;

const styles = StyleSheet.create({
  container: {
    padding: spacing(16),
    gap: spacing(12),
    borderWidth: 0.3,
    borderRadius: 16,
  },
  selected: { borderColor: Colors.primary, borderWidth: 1.5 },
  tick: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  startRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
  },
  gapRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing(40),
  },
  iconWrapper: {
    width: 48,
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
  },
  typeView: {
    paddingHorizontal: spacing(7),
    paddingVertical: spacing(2),
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 100,
  },
  actionBtn: {
    width: 36,
    height: 36,
    marginLeft: spacing(12),
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  col: {
    gap: spacing(4),
  },
  badgeView: {
    paddingHorizontal: spacing(12),
    paddingVertical: spacing(4),
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 100,
  },
  box: {
    padding: spacing(12),
    gap: spacing(8),
    borderRadius: 14,
  },
});
