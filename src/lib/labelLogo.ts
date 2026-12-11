/**
 * The brand logo for labels, as a data URL: labels are drawn as one picture, so the logo
 * has to be inside it (a web link would come out empty in the PDF or the PNG).
 */
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

/** Cloudinary can send a small PNG, so big or unusual logo files still print */
const smallPng = (url: string) =>
  url.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, "$1c_limit,w_400,h_400,f_png/");

/** The picture type, read from the first bytes of the file */
const mimeOf = (base64: string) => {
  if (base64.startsWith("iVBOR")) return "image/png";
  if (base64.startsWith("/9j/")) return "image/jpeg";
  if (base64.startsWith("UklGR")) return "image/webp";
  if (base64.startsWith("R0lG")) return "image/gif";
  throw new Error("The logo is not a picture");
};

async function download(url: string) {
  if (Platform.OS === "web") {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Logo: ${res.status}`);
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.onerror = () => fail(reader.error);
      reader.readAsDataURL(blob);
    });
    return dataUrl.replace(/^data:[^,]*,/, "");
  }
  const to = `${FileSystem.cacheDirectory}label-logo`;
  const { uri, status } = await FileSystem.downloadAsync(url, to);
  if (status !== 200) throw new Error(`Logo: ${status}`);
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
}

export async function loadLabelLogo(logoUrl: string) {
  if (logoUrl.startsWith("data:image")) return logoUrl;
  // older accounts may have the picture itself saved instead of a link
  const base64 = /^https?:\/\//.test(logoUrl) ? await download(smallPng(logoUrl)) : logoUrl;
  return `data:${mimeOf(base64)};base64,${base64}`;
}
