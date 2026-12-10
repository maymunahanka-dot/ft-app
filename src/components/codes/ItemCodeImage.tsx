import { tl } from "@/src/i18n";
import { barcodeOk, codeSvg, CodeType } from "@/src/lib/itemCodes";
import { scaleFontSize } from "@/src/utils/random";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { Choices } from "./ui";

function drawn(code: string, type: CodeType) {
  try {
    return codeSvg(code, type);
  } catch {
    return null; // too long to draw
  }
}

/** An item's code as a picture, with a QR / Barcode switch */
export default function ItemCodeImage({ code }: { code: string }) {
  const canBar = barcodeOk(code);
  const [picked, setPicked] = useState<CodeType>("qr");
  const type = canBar ? picked : "qr";
  const xml = drawn(code, type);

  return (
    <View style={styles.wrap}>
      <Choices
        value={type}
        onChange={setPicked}
        options={[
          { value: "qr", label: "QR code" },
          { value: "barcode", label: "Barcode", disabled: !canBar },
        ]}
      />
      <View style={styles.box}>
        {xml ? (
          <SvgXml key={type} xml={xml} width={type === "qr" ? 140 : 220} height={type === "qr" ? 140 : 73} />
        ) : (
          <Text style={styles.code}>{tl("This code is too long to draw.")}</Text>
        )}
        <Text selectable style={styles.code}>{code}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  // codes stay black on white, also in dark mode, so they can be scanned
  box: { backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB", padding: 16, gap: 8, alignItems: "center" },
  code: { fontFamily: "medium", fontSize: scaleFontSize(13), color: "#111827", letterSpacing: 0.5 },
});
