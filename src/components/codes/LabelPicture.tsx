import { useEffect } from "react";
import { Platform, View } from "react-native";
import { WebView } from "react-native-webview";

export type Picture = { svg: string; width: number; height: number };

/** Turns the drawing into a PNG inside a small unseen web page (no extra native code needed) */
const script = (p: Picture) => `
  (function () {
    var send = function (o) { window.ReactNativeWebView.postMessage(JSON.stringify(o)); };
    var im = new Image();
    var draw = function () {
      try {
        var cv = document.createElement("canvas");
        cv.width = ${p.width}; cv.height = ${p.height};
        cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        send({ url: cv.toDataURL("image/png") });
      } catch (e) { send({ error: String(e) }); }
    };
    // iPhones say "loaded" before the logo inside the drawing is ready: wait a little
    im.onload = function () { setTimeout(draw, ${p.svg.includes("<image") ? 500 : 0}); };
    im.onerror = function () { send({ error: "draw" }); };
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(${JSON.stringify(p.svg).replace(/</g, "\\u003c")});
  })();`;

async function drawInBrowser(p: Picture): Promise<string> {
  const im = new window.Image();
  await new Promise((res, rej) => {
    im.onload = res;
    im.onerror = rej;
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.svg)}`;
  });
  const cv = document.createElement("canvas");
  cv.width = p.width;
  cv.height = p.height;
  cv.getContext("2d")!.drawImage(im, 0, 0, p.width, p.height);
  return cv.toDataURL("image/png");
}

/** Mount it with a drawing; onDone gets the PNG (data URL), or null if it could not be made. */
export default function LabelPicture({ picture, onDone }: { picture: Picture; onDone: (dataUrl: string | null) => void }) {
  useEffect(() => {
    if (Platform.OS === "web") drawInBrowser(picture).then(onDone, () => onDone(null));
    // runs once for each drawing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picture]);

  if (Platform.OS === "web") return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }}>
      <WebView
        originWhitelist={["*"]}
        javaScriptEnabled
        source={{ html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>${script(picture)}</script></body></html>` }}
        onMessage={(e) => {
          const msg = JSON.parse(e.nativeEvent.data);
          onDone(msg.url ?? null);
        }}
        onError={() => onDone(null)}
      />
    </View>
  );
}
