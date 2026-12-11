import { HapticTab } from "@/src/components/haptic-tab";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { useDesignStore } from "@/src/stores/designSlice";
import MoneyAmount from "@/src/components/shared/MoneyAmount";
import { scale, scaleFontSize, spacing } from "@/src/utils/random";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft, Pencil, Trash2 } from "lucide-react-native";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTranslation } from "react-i18next";
import { t as tx } from "@/src/i18n";
import { tl } from "@/src/i18n";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const ViewDesignItemScreen = () => {
  const { t: tx } = useTranslation();
  const { id } = useLocalSearchParams();
  const { isDark } = useTheme();
  const { top } = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : "rgba(10, 10, 10, 1)";
  const subTextColor = isDark ? "rgba(160,160,160,1)" : "rgba(106, 114, 130, 1)";
  const labelColor = isDark ? "rgba(180,180,180,1)" : "rgba(74, 85, 101, 1)";
  const noteBoxBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(254, 252, 232, 1)";
  const noteBoxText = isDark ? "rgba(200,200,200,1)" : "rgba(74, 85, 101, 1)";
  const badgeBg = isDark ? "rgba(255,140,0,0.15)" : "rgba(255, 237, 212, 1)";
  const badgeText = isDark ? "rgba(255,160,60,1)" : "rgba(202, 53, 0, 1)";
  const chevronColor = isDark ? "rgba(200,200,200,1)" : "rgba(54, 65, 83, 1)";
  const headerTitleColor = isDark ? Colors.text.white : "rgba(54, 65, 83, 1)";
  const recImgBorder = isDark ? "rgba(22,152,141,0.5)" : "rgba(22, 152, 141, 1)";
  const deleteBtnBg = isDark ? "rgba(231,0,11,0.15)" : "rgba(254, 242, 242, 1)";

  const loading = useDesignStore((state) => state.loading);
  const designs = useDesignStore((state) => state.designs);
  const deleteDesign = useDesignStore((state) => state.deleteDesign);
  const foundDesign = designs.find((prev) => prev.id === id.toString());

  const handleDeleteDesign = async () => {
    if (!foundDesign) return;
    try {
      await deleteDesign(foundDesign.id);
      // stay here if it could not be deleted
      if (!useDesignStore.getState().designs.some((d) => d.id === foundDesign.id)) handleBack();
    } catch (err) {
      console.error("Error deleting design", err);
    }
  };

  const confirmDelete = () =>
    Alert.alert(tl("Delete this design?"), tl("This cannot be undone."), [
      { text: tl("Cancel"), style: "cancel" },
      { text: tl("Delete"), style: "destructive", onPress: handleDeleteDesign },
    ]);

  const handleBack = () => router.replace("/(tabs)/Designs");

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: top }]}>
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* header */}
      <View style={styles.header}>
        <HapticTab
          style={styles.backBtn}
          hitSlop={20}
          onPress={handleBack}
        >
          <ChevronLeft size={scale(20)} color={chevronColor} strokeWidth={1.5} />
        </HapticTab>
        <Text style={[styles.reg16, { color: headerTitleColor, flex: 1 }]} numberOfLines={1}>
          {tx("auto.designDetails_583c")}
        </Text>
        {foundDesign && (
          <View style={styles.headerActions}>
            <HapticTab
              style={[styles.headerBtn, { backgroundColor: isDark ? "rgba(22,152,141,0.18)" : "rgba(232, 245, 244, 1)" }]}
              accessibilityLabel={tx("auto.editDesign_1317")}
              onPress={() => router.push({ pathname: "/protected/design/[id]", params: { id: foundDesign.id } })}
            >
              <Pencil size={scale(16)} color={Colors.primary} />
            </HapticTab>
            <Pressable
              style={[styles.headerBtn, { backgroundColor: deleteBtnBg }]}
              accessibilityRole="button"
              accessibilityLabel={tl("Delete")}
              onPress={confirmDelete}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="rgba(231, 0, 11, 1)" />
              ) : (
                <Trash2 size={scale(16)} color="rgba(231, 0, 11, 1)" />
              )}
            </Pressable>
          </View>
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: spacing(20),
          paddingBottom: spacing(40),
        }}
        keyboardDismissMode="interactive"
      >
        <View style={styles.content}>
          {/* image */}
          {foundDesign?.imageUrl?.trim() ? (
            <View style={{ gap: spacing(12) }}>
              <Image source={{ uri: foundDesign.imageUrl }} style={styles.designImg} />
              <Image
                source={{ uri: foundDesign.imageUrl }}
                style={[styles.recImg, { borderColor: recImgBorder }]}
              />
            </View>
          ) : (
            <View style={{ paddingVertical: spacing(30) }}>
              <Text style={[styles.reg24, { textAlign: "center", color: subTextColor }]}>
                {tx("auto.noImage_33cf")}
              </Text>
            </View>
          )}

          {/* name + badge */}
          <View style={[styles.col, { gap: spacing(8) }]}>
            <Text style={[styles.reg24, { color: textColor }]}>{foundDesign?.name}</Text>
            <View style={[styles.badge, { backgroundColor: badgeBg }]}>
              <Text style={[styles.reg12, { color: badgeText }]}>{tx("auto.available_7c62")}</Text>
            </View>
          </View>

          {/* price */}
          <View style={styles.col}>
            <Text style={[styles.reg12, { color: subTextColor }]}>{tx("auto.startingPrice_6190")}</Text>
            <MoneyAmount amount={Number(foundDesign?.price) || 0} color={textColor} primarySize={scaleFontSize(16)} />
          </View>

          {/* category + client */}
          {(() => {
            const d = (foundDesign ?? {}) as any;
            const category = d.category === "Others" && d.customCategory ? d.customCategory : d.category;
            const rows = [
              { label: tl("Category"), value: category },
              { label: tl("Client"), value: d.clientName },
              { label: tl("Client Phone"), value: d.clientPhone },
            ].filter((r) => String(r.value ?? "").trim());
            return rows.length ? (
              <View style={[styles.col, { gap: spacing(10) }]}>
                {rows.map((r) => (
                  <View key={r.label} style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing(12) }}>
                    <Text style={[styles.reg14, { color: subTextColor }]}>{r.label}</Text>
                    <Text style={[styles.reg14, { color: textColor, flexShrink: 1, textAlign: "right" }]}>{String(r.value)}</Text>
                  </View>
                ))}
              </View>
            ) : null;
          })()}

          {/* description (create saves "description"; older designs may have "notes") */}
          <View style={[styles.col, { gap: spacing(12) }]}>
            <Text style={[styles.reg14, { color: labelColor }]}>{tl("Description")}</Text>
            <View style={[styles.notebox, { backgroundColor: noteBoxBg }]}>
              <Text style={[styles.reg14, { color: noteBoxText }]}>
                {String((foundDesign as any)?.description || foundDesign?.notes || "").trim() || tl("No description")}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

export default ViewDesignItemScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing(16),
    paddingTop: spacing(12),
    paddingBottom: spacing(8),
  },
  headerActions: {
    flexDirection: "row",
    gap: spacing(10),
  },
  headerBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
  },
  backBtn: {
    width: 32,
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  col: {
    gap: spacing(4),
  },
  reg12: {
    fontFamily: "regular",
    fontSize: scaleFontSize(12),
  },
  reg14: {
    fontFamily: "regular",
    fontSize: scaleFontSize(14),
  },
  reg16: {
    fontFamily: "regular",
    fontSize: scaleFontSize(16),
  },
  reg24: {
    fontFamily: "regular",
    fontSize: scaleFontSize(24),
    lineHeight: 32,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    gap: spacing(20),
  },
  designImg: {
    width: "100%",
    height: SCREEN_HEIGHT * 0.4,
    borderRadius: 16,
  },
  recImg: {
    width: 80,
    aspectRatio: 1,
    borderRadius: 14,
    borderWidth: 1,
  },
  badge: {
    paddingHorizontal: spacing(12),
    paddingVertical: spacing(6),
    borderRadius: 16,
    alignSelf: "flex-start",
  },
  notebox: {
    padding: spacing(12),
    borderRadius: 14,
  },
});
