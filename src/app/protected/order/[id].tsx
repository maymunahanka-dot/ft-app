import MoneyAmount from "@/src/components/shared/MoneyAmount";
import { HapticTab } from "@/src/components/haptic-tab";
import SelectFilterModal from "@/src/components/shared/modal/SelectFilterModal";
import { Styles } from "@/src/constants/styles";
import { Colors } from "@/src/constants/theme";
import { useTheme } from "@/src/context/ThemeContext";
import { useOrderStore } from "@/src/stores/orderSlice";
import { ClientMeasurements } from "@/src/types/client";
import { OrderStatus } from "@/src/types/Order";
import {
  CapitalizeFirstName,
  FormatMeasurementsForUI,
  GetInitials,
  scale,
  scaleFontSize,
  spacing,
} from "@/src/utils/random";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Calendar,
  Check,
  ChevronLeft,
  Dot,
  Package,
  Pencil,
  Phone,
  Ruler,
  Trash2,
} from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

const orderStatusList = [
  {
    label: "Pending",
    value: "pending",
  },
  {
    label: "Confirmed",
    value: "confirmed",
  },
  {
    label: "In Progress",
    value: "in-progress",
  },
  {
    label: "Completed",
    value: "completed",
  },
  {
    label: "Delivered",
    value: "delivered",
  },
  {
    label: "Cancelled",
    value: "cancelled",
  },
];

type StandProps = {
  active: boolean;
  title: string;
  isDark?: boolean;
};

const StatusStand = ({ active, title, isDark }: StandProps) => {
  useTranslation(); // re-render when the language changes
  const iconColor = active ? "#00A63E" : isDark ? "rgba(100,100,100,1)" : "#99A1AF";
  const bgColor = active ? (isDark ? "rgba(0,100,50,0.3)" : "#DCFCE7") : isDark ? "rgba(255,255,255,0.08)" : "#E5E7EB";
  const stickColor = active ? (isDark ? "rgba(0,160,80,0.3)" : "#B9F8CF") : isDark ? "rgba(255,255,255,0.06)" : "#D1D5DC";
  const titleColor = isDark ? "rgba(180,180,180,1)" : "#4A5565";

  return (
    <View style={[styles.gapRow, { alignItems: "flex-start" }]}>
      <View style={styles.stand}>
        <View style={[styles.iconWrapper, { backgroundColor: bgColor }]}>
          {active ? (
            <Check size={scale(12)} color={iconColor} />
          ) : (
            <Dot size={scale(18)} color={iconColor} />
          )}
        </View>
        <View style={[styles.stick, { backgroundColor: stickColor }]} />
      </View>
      <Text style={[styles.reg14, { color: titleColor }]}>{tl(title)}</Text>
    </View>
  );
};

const OrderDetailScreen = () => {
  const { t: tx } = useTranslation();
  const { id } = useLocalSearchParams();

  const orderId = id.toString();

  const loading = useOrderStore((state) => state.loading);
  const deleteOrder = useOrderStore((state) => state.deleteOrder);
  const updateOrderStatus = useOrderStore((state) => state.updateOrderStatus);
  const orders = useOrderStore((state) => state.orders);
  const order = orders.find((prev) => prev.id === orderId);

  // Debug — log order fields to see what client data is present
  if (order) {
    console.log("[OrderDetail] order client fields:", {
      clientName: order.clientName,
      clientPhone: order.clientPhone,
      clientEmail: order.clientEmail,
      clientId: order.clientId,
    });
  }

  const { isDark } = useTheme();
  const { top } = useSafeAreaInsets();

  const bg = isDark ? "#0f0f0f" : "white";
  const textColor = isDark ? Colors.text.white : "rgba(54, 65, 83, 1)";
  const subTextColor = isDark ? "rgba(160,160,160,1)" : Colors.text.gray;
  const boxBg = isDark ? "rgba(255,255,255,0.05)" : "#F9FAFB";
  const sectionLabelColor = isDark ? "rgba(160,160,160,1)" : Colors.text.black;
  const updateLinkColor = isDark ? "rgba(80,200,180,1)" : "#0D6B62";

  const pricingBoxBg = isDark ? "rgba(80,60,0,0.3)" : "#FFFBEB";
  const pricingBoxBorder = isDark ? "rgba(120,90,0,0.5)" : "#FEE685";
  const pricingDivider = isDark ? "rgba(120,90,0,0.5)" : "#FFD230";
  const pricingText = isDark ? Colors.text.white : Colors.text.black;
  const depositColor = isDark ? "rgba(80,200,100,1)" : "#008236";
  const balanceColor = isDark ? "rgba(255,140,60,1)" : "#973C00";

  const isCompleted = order?.status === "completed";
  const isCancelled = order?.status === "cancelled";

  const badgeTextColor = isCompleted
    ? "rgba(0, 130, 54, 1)"
    : isCancelled
      ? "rgba(193, 0, 7, 1)"
      : "rgba(0, 130, 54, 1)";
  const badgeBgColor = isDark
    ? isCompleted ? "rgba(0,100,50,0.25)" : isCancelled ? "rgba(193,0,7,0.2)" : "rgba(0,100,50,0.25)"
    : isCompleted ? "rgba(220, 252, 231, 1)" : isCancelled ? "rgba(255, 226, 226, 1)" : "rgba(220, 252, 231, 1)";

  const [statusModal, setStatusModal] = useState(false);
  const toggleStatusModal = () => setStatusModal((prev) => !prev);

  // The saved status (older web orders used "Active" / "Archived")
  const normaliseStatus = (s?: string): OrderStatus => {
    const v = String(s ?? "").toLowerCase();
    if (v === "active") return "in-progress";
    if (v === "archived") return "completed";
    return (v || "pending") as OrderStatus;
  };
  const orderStatus = normaliseStatus(order?.status);
  const handleTimelineChange = async (option: string) => {
    if (!order?.id || option === orderStatus) return;
    await updateOrderStatus(order.id, option as OrderStatus);
  };

  const measurementList = FormatMeasurementsForUI(
    (order?.measurements as ClientMeasurements) ?? {
      neck: "",
      chest: "",
      waist: "",
      hips: "",
      shoulder: "",
      sleeve: "",
      bicep: "",
      wrist: "",
      inseam: "",
      outseam: "",
      thigh: "",
      calf: "",
      ankle: "",
      back: "",
      armhole: "",
      bust: "",
      length: "",
    },
  );

  const ORDER_FLOW: OrderStatus[] = [
    "pending",
    "confirmed",
    "in-progress",
    "completed",
    "delivered",
  ];

  // Extra details saved on create
  const o = (order ?? {}) as any;
  const deliveryDateText = (() => {
    if (!o.dueDate) return "";
    const d = new Date(o.dueDate);
    return isNaN(d.getTime()) ? String(o.dueDate) : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  })();
  const extraItems: { name?: string; price?: number | string }[] = Array.isArray(o.additionalItems) ? o.additionalItems : [];
  const basePrice = Number(o.basePrice) || 0;
  const specialInstructions = String(o.specialInstructions || o.notes || "").trim();

  const getStatusIndex = (status: OrderStatus) => ORDER_FLOW.indexOf(status);

  const currentStatusIndex = getStatusIndex(orderStatus);

  const handleDeleteOrder = async () => {
    try {
      const deletedId = order?.id ?? "";
      await deleteOrder(deletedId);
      // stay here if it could not be deleted
      if (!useOrderStore.getState().orders.some((prev) => prev.id === deletedId)) handleBack();
    } catch (err) {
      console.error("Error deleting order", err);
    }
  };

  const confirmDelete = () =>
    Alert.alert(tl("Delete this order?"), tl("This cannot be undone."), [
      { text: tl("Cancel"), style: "cancel" },
      { text: tl("Delete"), style: "destructive", onPress: handleDeleteOrder },
    ]);

  const handleBack = () => {
    router.replace("/(tabs)/Orders");
  };

  return (
    <>
      <View
        style={{ flex: 1, paddingTop: top, backgroundColor: bg }}
      >
        <StatusBar style={isDark ? "light" : "dark"} />

        <View style={[styles.row, { paddingHorizontal: spacing(16), paddingTop: spacing(12), paddingBottom: spacing(8) }]}>
          <View style={styles.header}>
            <HapticTab
              hitSlop={20}
              style={{
                height: 32,
                justifyContent: "center",
                alignItems: "center",
              }}
              onPress={handleBack}
            >
              <ChevronLeft
                size={scale(20)}
                color={isDark ? "rgba(200,200,200,1)" : "rgba(54, 65, 83, 1)"}
                strokeWidth={1.5}
              />
            </HapticTab>

            <Text style={[styles.reg24, { color: textColor }]}>{tx("auto.orderDetails_abb7")}</Text>
          </View>

          {order && (
            <View style={styles.headerActions}>
              <HapticTab
                style={[styles.headerBtn, { backgroundColor: isDark ? "rgba(22,152,141,0.18)" : "rgba(232, 245, 244, 1)" }]}
                accessibilityLabel={tl("Edit order")}
                onPress={() => router.push({ pathname: "/protected/form/create-order", params: { orderId: order.id } })}
              >
                <Pencil size={scale(16)} color={Colors.primary} />
              </HapticTab>
              <Pressable
                style={[styles.headerBtn, { backgroundColor: isDark ? "rgba(231,0,11,0.15)" : "rgba(254, 242, 242, 1)" }]}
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
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={{
            flexGrow: 1,
            paddingVertical: spacing(30),
          }}
          keyboardDismissMode="interactive"
        >
          <View style={styles.content}>
            <Text style={[styles.reg14, { color: subTextColor }]}>#{order?.id.slice(0, 10)}</Text>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: badgeBgColor,
                  borderColor: badgeTextColor,
                },
              ]}
            >
              <View style={[styles.statusDot, { backgroundColor: badgeTextColor }]} />
              <Text style={[styles.reg14, { color: badgeTextColor, fontFamily: "medium" }]}>
                {CapitalizeFirstName(order?.status)}
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={[styles.reg14, { color: sectionLabelColor }]}>{tx("auto.clientInformation_9b2e")}</Text>
              <View style={[styles.box, { backgroundColor: boxBg }]}>
                <View style={[styles.gapRow]}>
                  <View style={styles.bgView}>
                    <Text style={[styles.reg16, { color: "white" }]}>
                      {GetInitials(order?.clientName)}
                    </Text>
                  </View>

                  <Text style={[styles.reg14, { color: sectionLabelColor }]}>
                    {CapitalizeFirstName(order?.clientName) || tx("auto.noClient_1619")}
                  </Text>
                </View>

                <View style={styles.gapRow}>
                  <Phone size={scale(18)} color={Colors.primary} />
                  <Text style={[styles.reg14, { color: sectionLabelColor }]}>
                    {order?.clientPhone || tx("auto.nA_08d2")}
                  </Text>
                </View>
                {(order?.clientEmail) ? (
                  <View style={styles.gapRow}>
                    <Text style={[styles.reg14, { color: Colors.primary }]}>@</Text>
                    <Text style={[styles.reg14, { color: sectionLabelColor }]}>
                      {order.clientEmail}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.section}>
                <Text style={[styles.reg14, { color: sectionLabelColor }]}>{tx("auto.orderDetails_abb7")}</Text>
                <View style={[styles.box, { backgroundColor: boxBg }]}>
                  <View style={[styles.gapRow, { alignItems: "flex-start" }]}>
                    <Package
                      size={scale(20)}
                      color={Colors.primary}
                      height={30}
                    />
                    <View style={[styles.col, { gap: spacing(4) }]}>
                      <Text style={[styles.reg14, { color: subTextColor }]}>
                        {tx("auto.item_ecdd")}
                      </Text>
                      <Text style={[styles.reg14, { color: sectionLabelColor }]}>
                        {order?.name || order?.garmentDescription || tx("auto.notSpecified_eb89")}
                      </Text>
                      <Text
                        style={[
                          styles.reg14,
                          {
                            fontSize: scaleFontSize(12),
                            color: subTextColor,
                          },
                        ]}
                      >
                        {order?.garmentType}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.gapRow, { alignItems: "flex-start" }]}>
                    <Ruler
                      size={scale(20)}
                      color={Colors.primary}
                      height={30}
                    />
                    <View style={[styles.col, { gap: spacing(4) }]}>
                      <Text style={[styles.reg14, { color: subTextColor }]}>
                        {tx("auto.fabric_a010")}
                      </Text>
                      <Text style={[styles.reg14, { color: sectionLabelColor }]}>
                        {order?.fabric ? order?.fabric : tx("auto.notSpecified_eb89")}
                      </Text>
                      <Text
                        style={[
                          styles.reg14,
                          {
                            fontSize: scaleFontSize(12),
                            color: subTextColor,
                          },
                        ]}
                      >
                        {order?.quantity}{" "}{tx("auto.pc_793d")}
                        {(order?.quantity ?? 0) > 1 ? "s" : ""}
                      </Text>
                    </View>
                  </View>

                  {/* Delivery date */}
                  <View style={[styles.gapRow, { alignItems: "flex-start" }]}>
                    <Calendar size={scale(20)} color={Colors.primary} height={30} />
                    <View style={[styles.col, { gap: spacing(4) }]}>
                      <Text style={[styles.reg14, { color: subTextColor }]}>{tl("Delivery Date")}</Text>
                      <Text style={[styles.reg14, { color: sectionLabelColor }]}>{deliveryDateText || tx("auto.notSpecified_eb89")}</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={[styles.reg14, { color: sectionLabelColor }]}>{tx("auto.measurements_737b")}</Text>
              <View style={styles.measurements}>
                {measurementList.map((measure, index) => (
                  <View style={styles.measure} key={index}>
                    <Text
                      style={[
                        styles.reg14,
                        {
                          fontSize: scaleFontSize(12),
                          color: subTextColor,
                        },
                      ]}
                    >
                      {tl(measure.label)}
                    </Text>
                    <Text style={[styles.reg14, { color: sectionLabelColor }]}>{measure.value}&quot;</Text>
                  </View>
                ))}
              </View>

              <View style={styles.section}>
                <Text style={[styles.reg14, { color: sectionLabelColor }]}>{tx("auto.pricing_a0d9")}</Text>
                <View
                  style={[
                    styles.box,
                    {
                      backgroundColor: pricingBoxBg,
                      borderWidth: 1,
                      borderColor: pricingBoxBorder,
                      borderRadius: 16,
                    },
                  ]}
                >
                  {basePrice > 0 && extraItems.length > 0 ? (
                    <View style={[styles.row]}>
                      <Text style={[Styles.reg14, { color: pricingText }]}>{tl("Base Price")}</Text>
                      <MoneyAmount amount={basePrice} color={pricingText} align="end" primarySize={14} />
                    </View>
                  ) : null}
                  {extraItems.map((it, i) => (
                    <View style={[styles.row]} key={`extra-${i}`}>
                      <Text style={[Styles.reg14, { color: pricingText, flexShrink: 1 }]}>+ {it.name || tl("Additional item")}</Text>
                      <MoneyAmount amount={Number(it.price) || 0} color={pricingText} align="end" primarySize={14} />
                    </View>
                  ))}
                  <View style={[styles.row]}>
                    <Text style={[Styles.reg14, { color: pricingText }]}>
                      {tx("auto.totalAmount_490a")}
                    </Text>
                    <MoneyAmount amount={Number(order?.price) || 0} color={pricingText} align="end" primarySize={16} />
                  </View>
                  <View style={[styles.row]}>
                    <Text style={[Styles.reg14, { color: depositColor }]}>
                      {tx("auto.depositPaid_06f8")}
                    </Text>
                    <MoneyAmount amount={Number(order?.deposit) || 0} color={pricingText} align="end" primarySize={16} />
                  </View>
                  <View
                    style={[
                      styles.row,
                      {
                        borderTopWidth: 1,
                        borderTopColor: pricingDivider,
                        paddingTop: spacing(12),
                      },
                    ]}
                  >
                    <Text style={[Styles.reg14, { color: balanceColor }]}>
                      {tx("auto.balanceDue_5a6b")}
                    </Text>
                    <MoneyAmount amount={Number(order?.balance) || 0} color={pricingText} align="end" primarySize={16} />
                  </View>
                </View>
              </View>
            </View>

            {specialInstructions ? (
              <View style={styles.section}>
                <Text style={[styles.reg14, { color: sectionLabelColor }]}>{tl("Special Instructions / Notes")}</Text>
                <View style={[styles.box, { backgroundColor: boxBg }]}>
                  <Text style={[styles.reg14, { color: textColor }]}>{specialInstructions}</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <View style={styles.row}>
                <Text style={[styles.reg14, { color: sectionLabelColor }]}>{tx("auto.orderTimeline_bfbc")}</Text>
                <Pressable hitSlop={20} onPress={toggleStatusModal}>
                  <Text style={[styles.reg14, { color: updateLinkColor }]}>
                    {tx("auto.updateTimeline_37e9")}
                  </Text>
                </Pressable>
              </View>
              <View style={[styles.box, { backgroundColor: boxBg }]}>
                <View style={styles.statusStands}>
                  {order?.status === "cancelled" ? (
                    <View style={styles.statusStands}>
                      <StatusStand title={tx("auto.orderCancelled_1f14")} active isDark={isDark} />
                    </View>
                  ) : (
                    ORDER_FLOW.map((status, index) => (
                      <StatusStand
                        key={status}
                        title={CapitalizeFirstName(status.replace("-", " "))}
                        active={index <= currentStatusIndex}
                        isDark={isDark}
                      />
                    ))
                  )}
                </View>
              </View>
            </View>

          </View>
        </ScrollView>
      </View>
      {statusModal && (
        <SelectFilterModal
          data={orderStatusList}
          visible={statusModal}
          handleOption={(option) => handleTimelineChange(option)}
          selected={orderStatus}
          onClose={() => setStatusModal(false)}
        />
      )}
    </>
  );
};

export default OrderDetailScreen;

const styles = StyleSheet.create({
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
  header: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: spacing(8),
  },
  col: {
    gap: spacing(4),
  },
  reg14: {
    fontFamily: "regular",
    fontSize: scaleFontSize(14),
  },
  reg16: {
    fontFamily: "regular",
    fontSize: scaleFontSize(14),
  },
  reg24: {
    fontFamily: "regular",
    fontSize: scaleFontSize(24),
    lineHeight: 32,
  },
  reg30: {
    fontFamily: "regular",
    fontSize: scaleFontSize(30),
    color: "white",
    lineHeight: 36,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    gap: spacing(16),
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  gapRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: spacing(12),
  },
  red: {
    color: "rgba(251, 44, 54, 1)",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing(8),
    paddingHorizontal: spacing(14),
    paddingVertical: spacing(8),
    borderRadius: 100,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 100,
  },
  bgView: {
    width: 48,
    aspectRatio: 1,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 100,
  },
  section: {
    gap: spacing(12),
  },
  box: {
    padding: spacing(16),
    gap: spacing(12),
    borderRadius: 16,
  },
  measurements: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing(12),
  },
  measure: {
    width: `${90 / 3}%`,
    gap: spacing(5),
    justifyContent: "center",
    alignItems: "center",
  },
  stand: {
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "flex-start",
  },
  iconWrapper: {
    width: 32,
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 100,
  },
  stick: {
    width: 2,
    height: 32,
  },
  statusStands: {
    gap: spacing(15),
  },
});
