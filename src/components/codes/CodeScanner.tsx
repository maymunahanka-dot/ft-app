import { Colors } from "@/src/constants/theme";
import { tl } from "@/src/i18n";
import { CODE_TYPES, codeCamera } from "@/src/lib/codeCamera";
import { normalizeCode } from "@/src/lib/itemCodes";
import { scaleFontSize, spacing } from "@/src/utils/random";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { Flashlight, FlashlightOff, Image as ImageIcon, ScanLine } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Btn, useCodeColors } from "./ui";

type Props = {
  onCode: (code: string) => void;
  /** false turns the camera off (another screen is in front) */
  active?: boolean;
};

/** A code still in front of the camera is read many times a second: count it as one scan */
const SAME_CODE_MS = 1500;

/**
 * Reads QR codes and barcodes: with the camera, from a photo, or typed in.
 * Once camera access has been given it starts by itself.
 */
export default function CodeScanner({ onCode, active = true }: Props) {
  useTranslation(); // re-render when the language changes
  const c = useCodeColors();
  const [granted, setGranted] = useState(false);
  const [blocked, setBlocked] = useState(false); // refused for good: only phone settings can turn it on
  const [torch, setTorch] = useState(false);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const last = useRef({ code: "", at: 0 });

  useEffect(() => {
    if (!codeCamera || !active) return;
    let gone = false;
    const check = () =>
      codeCamera!.Camera.getCameraPermissionsAsync()
        .then((p) => {
          if (gone) return;
          setGranted(p.granted);
          setBlocked(!p.granted && !p.canAskAgain);
        })
        .catch(() => {});
    check();
    return () => {
      gone = true;
    };
  }, [active]);

  const turnOn = async () => {
    if (!codeCamera) return;
    const p = await codeCamera.Camera.requestCameraPermissionsAsync();
    setGranted(p.granted);
    const refused = !p.granted && !p.canAskAgain;
    if (refused && blocked) Linking.openSettings();
    setBlocked(refused);
  };

  const report = (raw: string) => {
    const code = normalizeCode(raw);
    if (!code) return;
    setNote("");
    onCode(code);
  };

  const onScanned = ({ data }: { data: string }) => {
    const code = normalizeCode(data);
    const now = Date.now();
    const repeat = code === last.current.code && now - last.current.at < SAME_CODE_MS;
    last.current = { code, at: now };
    if (!code || repeat) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    report(code);
  };

  const fromPhoto = async () => {
    if (!codeCamera) return;
    const none = () => setNote(tl("No code found in that photo. Try a clearer one."));
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    if (picked.canceled) return;
    try {
      const found = await codeCamera.scanFromURLAsync(picked.assets[0].uri, [...CODE_TYPES]);
      if (found[0]?.data) report(found[0].data);
      else none();
    } catch {
      none();
    }
  };

  const submitTyped = () => {
    report(typed);
    setTyped("");
  };

  return (
    <View style={{ gap: spacing(12) }}>
      <View style={styles.cam}>
        {codeCamera && granted ? (
          <>
            {active && (
              <codeCamera.CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torch}
                barcodeScannerSettings={{ barcodeTypes: [...CODE_TYPES] }}
                onBarcodeScanned={onScanned}
              />
            )}
            <View pointerEvents="none" style={styles.frame} />
            <Text style={styles.hint}>{tl("Point the camera at the code")}</Text>
            <Pressable style={styles.torch} onPress={() => setTorch(!torch)} accessibilityRole="button" accessibilityLabel={tl("Light")} hitSlop={8}>
              {torch ? <FlashlightOff size={20} color="white" /> : <Flashlight size={20} color="white" />}
            </Pressable>
          </>
        ) : (
          <View style={styles.off}>
            <ScanLine size={40} color="rgba(255,255,255,0.8)" />
            <Text style={styles.offText}>
              {!codeCamera
                ? tl("Camera scanning needs the newest version of the app. You can type the code below.")
                : blocked
                  ? tl("Camera access is turned off. Turn it on in your phone settings.")
                  : tl("Allow the camera once, then it starts by itself.")}
            </Text>
            {codeCamera && <Btn kind="primary" title={blocked ? "Open settings" : "Turn on camera"} onPress={turnOn} />}
          </View>
        )}
      </View>

      <View style={styles.row}>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={submitTyped}
          placeholder={tl("Or type the code")}
          placeholderTextColor={c.sub}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.input }]}
        />
        <Btn title="Find" onPress={submitTyped} disabled={!typed.trim()} />
      </View>
      {codeCamera && <Btn title="Scan from a photo" icon={ImageIcon} onPress={fromPhoto} />}
      {note ? <Text style={[styles.note, { color: c.sub }]}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cam: { height: 260, borderRadius: 18, overflow: "hidden", backgroundColor: "#101828" },
  frame: {
    position: "absolute",
    alignSelf: "center",
    top: 40,
    width: 220,
    height: 160,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  hint: { position: "absolute", bottom: 16, alignSelf: "center", color: "white", fontFamily: "medium", fontSize: scaleFontSize(13) },
  torch: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  off: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  offText: { color: "rgba(255,255,255,0.9)", textAlign: "center", fontFamily: "regular", fontSize: scaleFontSize(13) },
  row: { flexDirection: "row", gap: spacing(8) },
  input: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing(14),
    fontFamily: "regular",
    fontSize: scaleFontSize(14),
  },
  note: { fontFamily: "regular", fontSize: scaleFontSize(13) },
});
