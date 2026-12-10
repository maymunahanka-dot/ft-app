/**
 * The phone's camera scanner (expo-camera). It needs an app build that includes it: on an
 * older build this is null and Smart Scan falls back to typing the code. Nothing crashes.
 */
import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

export const CODE_TYPES = ["qr", "code128", "code39", "ean13", "ean8", "upc_a", "upc_e"] as const;

export const codeCamera: typeof import("expo-camera") | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoCamera") ? require("expo-camera") : null;
