/**
 * Sends labels out of the app: to a printer, or saved / shared as one PDF or one picture.
 */
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { LabelEntry, LabelOptions, labelsDocument } from "./itemCodes";

const isWeb = Platform.OS === "web";
const fileName = (ext: "pdf" | "png") => `fashiontally-labels-${new Date().toISOString().slice(0, 10)}.${ext}`;

/** Browser preview only: the browser's own print screen */
function printInBrowser(html: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  frame.srcdoc = html;
  frame.onload = () => frame.contentWindow?.print();
  document.body.appendChild(frame);
  setTimeout(() => frame.remove(), 60000);
}

async function makePdf(entries: LabelEntry[], options: LabelOptions) {
  const { html, width, height } = labelsDocument(entries, options);
  const { uri } = await Print.printToFileAsync({ html, width, height, margins: { top: 0, right: 0, bottom: 0, left: 0 } });
  return uri;
}

export async function printLabels(entries: LabelEntry[], options: LabelOptions) {
  if (isWeb) return printInBrowser(labelsDocument(entries, options).html);
  // Printing the finished PDF keeps the exact label sizes on both Android and iPhone
  const uri = await makePdf(entries, options);
  try {
    await Print.printAsync({ uri });
  } catch (e: any) {
    // closing the print screen is not an error
    if (!/did not complete|cancel/i.test(String(e?.message))) throw e;
  }
}

const share = (uri: string, mimeType: string, UTI: string) => Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle: "FashionTally labels" });

export async function downloadLabelsPdf(entries: LabelEntry[], options: LabelOptions) {
  if (isWeb) return printInBrowser(labelsDocument(entries, options).html);
  const made = await makePdf(entries, options);
  const uri = `${FileSystem.cacheDirectory}${fileName("pdf")}`;
  await FileSystem.copyAsync({ from: made, to: uri });
  await share(uri, "application/pdf", "com.adobe.pdf");
}

/** Saves / shares a finished picture (base64 data URL) */
export async function sharePicture(dataUrl: string) {
  if (isWeb) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName("png");
    a.click();
    return;
  }
  const uri = `${FileSystem.cacheDirectory}${fileName("png")}`;
  await FileSystem.writeAsStringAsync(uri, dataUrl.replace(/^data:[^,]*,/, ""), { encoding: FileSystem.EncodingType.Base64 });
  await share(uri, "image/png", "public.png");
}
