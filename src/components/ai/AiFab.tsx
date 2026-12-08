import { Colors } from "@/src/constants/theme";
import { tl } from "@/src/i18n";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { useEffect, useMemo, useRef } from "react";
import { Animated, Dimensions, PanResponder, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const SIZE = 54;
const MARGIN = 12;
const POS_KEY = "ft_ai_fab_pos";

/**
 * Floating AI button shown on every page of the app. Tap → AI chat page.
 * Drag it anywhere; it snaps to the nearest side and remembers where it was left.
 */
export default function AiFab() {
  const { top, bottom } = useSafeAreaInsets();
  const pos = useRef(new Animated.ValueXY()).current;
  const current = useRef({ x: 0, y: 0 });
  const dragged = useRef(false);

  const bounds = () => {
    const { width, height } = Dimensions.get("window");
    return {
      minX: MARGIN,
      maxX: width - SIZE - MARGIN,
      minY: top + MARGIN,
      maxY: height - SIZE - bottom - MARGIN,
    };
  };
  const clamp = (x: number, y: number) => {
    const b = bounds();
    return { x: Math.min(Math.max(x, b.minX), b.maxX), y: Math.min(Math.max(y, b.minY), b.maxY) };
  };
  const place = (p: { x: number; y: number }) => {
    current.current = p;
    pos.setValue(p);
  };

  // Start bottom-right (above the system bar), or where it was left last time
  useEffect(() => {
    const b = bounds();
    place({ x: b.maxX, y: b.maxY - 70 });
    AsyncStorage.getItem(POS_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (typeof saved?.x === "number" && typeof saved?.y === "number") place(clamp(saved.x, saved.y));
      })
      .catch(() => {});
    // keep it on screen when the phone rotates
    const sub = Dimensions.addEventListener("change", () => place(clamp(current.current.x, current.current.y)));
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [top, bottom]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onPanResponderGrant: () => {
          dragged.current = false;
        },
        onPanResponderMove: (_e, g) => {
          if (Math.abs(g.dx) + Math.abs(g.dy) > 6) dragged.current = true;
          const p = clamp(current.current.x + g.dx, current.current.y + g.dy);
          pos.setValue(p);
        },
        onPanResponderRelease: (_e, g) => {
          if (!dragged.current) {
            router.push("/protected/ai" as any);
            return;
          }
          // snap to the nearest side
          const { width } = Dimensions.get("window");
          const b = bounds();
          const moved = clamp(current.current.x + g.dx, current.current.y + g.dy);
          const end = { x: moved.x + SIZE / 2 < width / 2 ? b.minX : b.maxX, y: moved.y };
          current.current = end;
          Animated.spring(pos, { toValue: end, useNativeDriver: false, friction: 7 }).start();
          AsyncStorage.setItem(POS_KEY, JSON.stringify(end)).catch(() => {});
        },
        onPanResponderTerminate: () => {
          pos.setValue(current.current);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [top, bottom],
  );

  return (
    <Animated.View
      style={[styles.wrap, { transform: pos.getTranslateTransform() }]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={tl("AI assistant")}
      // a tap (no drag) is handled in onPanResponderRelease
      onAccessibilityTap={() => router.push("/protected/ai" as any)}
      {...responder.panHandlers}
    >
      <LinearGradient colors={["#22c3b3", Colors.primary, "#1a4d3a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btn}>
        <Sparkles size={24} color="white" strokeWidth={2.2} />
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    top: 0,
    width: SIZE,
    height: SIZE,
    zIndex: 999,
    elevation: 12,
  },
  btn: {
    flex: 1,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    shadowColor: "#0D6B62",
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
});
