/**
 * Stock item codes: QR codes and barcodes for inventory items, and their labels.
 * The code is stored in the item's "barcode" field (separate from the SKU).
 * Same codes and label sizes as the web app. Everything is drawn on the phone, as SVG
 * in millimetres, so the preview, the print-out, the PDF and the picture all match.
 */
import JsBarcode from "jsbarcode";
import qrcode from "qrcode-generator";
import { InventoryItem } from "../types/inventory";

// codes may hold accents: encode them as UTF-8
(qrcode as any).stringToBytes = (qrcode as any).stringToBytesFuncs["UTF-8"];

export type CodeType = "qr" | "barcode";

/** A new short code, e.g. "FT7K2M9QX4" (works as QR and barcode). The server checks it is free. */
export const newItemCode = () => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, easy to read
  let out = "FT";
  for (let i = 0; i < 8; i++) out += abc[Math.floor(Math.random() * abc.length)];
  return out;
};

export const normalizeCode = (v: unknown) => String(v ?? "").trim();
export const sameCode = (a: unknown, b: unknown) =>
  normalizeCode(a) !== "" && normalizeCode(a).toLowerCase() === normalizeCode(b).toLowerCase();

/** Barcodes need plain characters; QR codes take anything */
export const barcodeOk = (code: unknown) => /^[\x20-\x7E]{1,40}$/.test(normalizeCode(code));

export type LabelLayoutId = "a4_24" | "a4_40" | "roll_50x25" | "roll_40x30";
type LabelLayout = { name: string; w: number; h: number; cols: number; rows: number; sheet: boolean };

/** Sizes in millimetres */
export const LABEL_LAYOUTS: Record<LabelLayoutId, LabelLayout> = {
  a4_24: { name: "24 labels per page", w: 70, h: 37, cols: 3, rows: 8, sheet: true },
  a4_40: { name: "40 labels per page", w: 52.5, h: 29.7, cols: 4, rows: 10, sheet: true },
  roll_50x25: { name: "50 × 25 mm", w: 50, h: 25, cols: 1, rows: 1, sheet: false },
  roll_40x30: { name: "40 × 30 mm", w: 40, h: 30, cols: 1, rows: 1, sheet: false },
};

export type LabelOptions = {
  layout: LabelLayoutId;
  type: CodeType;
  showName: boolean;
  showPrice: boolean;
  showCode: boolean;
  showSku: boolean;
  /** the brand logo as a data URL; left out when there is none or it is switched off */
  logo?: string | null;
  /** how to write the item's price */
  priceText: (item: InventoryItem) => string;
};
export type LabelEntry = { item: InventoryItem; copies: number };

const XML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => XML[c]);
const r = (n: number) => Math.round(n * 1000) / 1000;

/** Black squares of a code as one SVG path, in "module" units */
function codePath(code: string, type: CodeType): { d: string; w: number; h: number } {
  let d = "";
  if (type === "barcode") {
    const out: any = {};
    JsBarcode(out, code, { format: "CODE128" });
    const bits: string = out.encodings.map((e: any) => e.data).join("");
    for (const m of bits.matchAll(/1+/g)) d += `M${m.index} 0h${m[0].length}v1h-${m[0].length}z`;
    return { d, w: bits.length, h: 1 };
  }
  const qr = qrcode(0, "M");
  qr.addData(code);
  qr.make();
  const n = qr.getModuleCount();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.isDark(y, x)) continue;
      let len = 1;
      while (x + len < n && qr.isDark(y, x + len)) len++;
      d += `M${x} ${y}h${len}v1h-${len}z`;
      x += len;
    }
  }
  return { d, w: n, h: n };
}

/** One code drawn to fill the box x, y, w, h */
function codeInBox(code: string, type: CodeType, x: number, y: number, w: number, h: number) {
  const p = codePath(code, type);
  return `<path d="${p.d}" fill="#000" transform="translate(${r(x)} ${r(y)}) scale(${w / p.w} ${h / p.h})"/>`;
}

/** The code alone, for showing on screen */
export function codeSvg(value: string, type: CodeType) {
  const [w, h] = type === "qr" ? [100, 100] : [240, 80];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${codeInBox(normalizeCode(value), type, 0, 0, w, h)}</svg>`;
}

/** Cuts text that would run off the label (about 0.58 of the font size per letter) */
const fit = (text: string, size: number, maxW: number, perLetter = 0.58) => {
  const max = Math.max(1, Math.floor(maxW / (size * perLetter)));
  return text.length <= max ? text : `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
};

/** Up to two lines for the name */
function wrap(text: string, size: number, maxW: number) {
  const max = Math.max(1, Math.floor(maxW / (size * 0.58)));
  if (text.length <= max) return [text];
  const cut = text.lastIndexOf(" ", max);
  const at = cut > 0 ? cut : max;
  return [text.slice(0, at), fit(text.slice(at).trim(), size, maxW)];
}

type LogoBox = { w: number; h: number; align: "xMinYMid" | "xMidYMid" };
const LOGO_GAP = 0.8;

/** Where the logo goes: above the text (QR) or above the bars (barcode). null = no room. */
function logoBox(L: LabelLayout, qr: boolean, maxW: number, textH: number): LogoBox | null {
  // barcodes must keep 6 mm of bar height to scan well
  const room = (qr ? L.h - 3 - textH : L.h - 9 - textH) - LOGO_GAP;
  const h = Math.min(L.h * (qr ? 0.26 : 0.22), room);
  return h >= 2.5 ? { w: maxW, h, align: qr ? "xMinYMid" : "xMidYMid" } : null;
}

const logoImage = (href: string, x: number, y: number, box: LogoBox) =>
  `<image href="${esc(href)}" xlink:href="${esc(href)}" x="${r(x)}" y="${r(y)}" width="${r(box.w)}" height="${r(box.h)}" preserveAspectRatio="${box.align} meet"/>`;

/** Inside of one label, drawn in millimetres */
function labelInner(item: InventoryItem, o: LabelOptions) {
  const L = LABEL_LAYOUTS[o.layout];
  const code = normalizeCode(item.barcode);
  const small = L.h < 28;
  // a code with accents can't be a barcode: that label gets a QR code
  const qr = o.type === "qr" || !barcodeOk(code);
  const pad = 2;
  const side = Math.min(L.h - 3, L.w * 0.45);
  const maxW = qr ? L.w - side - pad * 3 : L.w - pad * 2;

  const lines: { t: string; size: number; bold?: boolean }[] = [];
  const nameSize = small ? 2.5 : 3;
  const tiny = small ? 2.1 : 2.4;
  const priceSize = small ? 2.9 : 3.5;
  if (o.showName) {
    const names = qr ? wrap(item.name || "", nameSize, maxW) : [fit(item.name || "", nameSize, maxW)];
    names.forEach((t) => lines.push({ t, size: nameSize, bold: true }));
  }
  if (o.showCode) {
    const size = Math.max(1.5, Math.min(tiny, maxW / (code.length * 0.62)));
    lines.push({ t: fit(code, size, maxW, 0.6), size });
  }
  if (o.showSku && item.sku) lines.push({ t: fit(`SKU ${item.sku}`, tiny, maxW), size: tiny });
  if (o.showPrice) lines.push({ t: fit(o.priceText(item), priceSize, maxW), size: priceSize, bold: true });

  const textH = lines.reduce((s, l) => s + l.size * 1.25, 0);
  const logo = o.logo ? logoBox(L, qr, maxW, textH) : null;
  const logoH = logo ? logo.h + LOGO_GAP : 0;
  const barH = Math.max(6, Math.min(L.h * 0.45, L.h - 3 - logoH - textH));
  const top = Math.max(1, (L.h - logoH - (qr ? 0 : barH + 1) - textH) / 2);
  const barTop = top + logoH;
  let out = qr
    ? codeInBox(code, "qr", pad, (L.h - side) / 2, side, side)
    : codeInBox(code, "barcode", pad + 1, barTop, L.w - (pad + 1) * 2, barH);

  if (logo && o.logo) out += logoImage(o.logo, qr ? pad * 2 + side : pad, top, logo);

  let y = qr ? top + logoH : barTop + barH + 1;
  const x = qr ? pad * 2 + side : L.w / 2;
  for (const l of lines) {
    const extra = `${l.bold ? ' font-weight="bold"' : ""}${qr ? "" : ' text-anchor="middle"'}`;
    out += `<text x="${r(x)}" y="${r(y + l.size)}" font-family="Arial, Helvetica, sans-serif" font-size="${r(l.size)}" fill="#000"${extra}>${esc(l.t)}</text>`;
    y += l.size * 1.25;
  }
  return out;
}

/** One label, for the preview */
export function labelSvg(item: InventoryItem, o: LabelOptions) {
  const L = LABEL_LAYOUTS[o.layout];
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${L.w} ${L.h}"><rect width="${L.w}" height="${L.h}" fill="#fff"/>${labelInner(item, o)}</svg>`;
}

/**
 * Keeps the (big) logo once per drawing: the first label holds the picture and the others
 * point to it, so 200 labels don't carry 200 copies of the logo.
 */
function shareLogo() {
  const seen = new Map<string, string>();
  return (inner: string) =>
    inner.replace(/<image ([^>]*?) x="([^"]*)" y="([^"]*)" (width="[^"]*" height="[^"]*" preserveAspectRatio="[^"]*")\/>/, (_all, href, x, y, box) => {
      const first = seen.get(box);
      const at = `transform="translate(${x} ${y})"`;
      if (first) return `<use href="#${first}" xlink:href="#${first}" ${at}/>`;
      const id = `ft-logo-${seen.size}`;
      seen.set(box, id);
      return `<g ${at}><image id="${id}" ${href} ${box}/></g>`;
    });
}

/** Every label to make, copies included (each item is drawn once) */
function allLabels(entries: LabelEntry[], o: LabelOptions) {
  return entries
    .filter((e) => normalizeCode(e.item.barcode))
    .flatMap((e) => {
      const inner = labelInner(e.item, o);
      return Array.from({ length: Math.max(1, Math.floor(e.copies) || 1) }, () => inner);
    })
    .map(shareLogo());
}

/** Printable page(s). Width and height are the paper size in points, for expo-print. */
export function labelsDocument(entries: LabelEntry[], o: LabelOptions) {
  const L = LABEL_LAYOUTS[o.layout];
  const labels = allLabels(entries, o);
  const W = L.sheet ? 210 : L.w;
  const H = L.sheet ? 297 : L.h;
  const perPage = L.cols * L.rows;
  const left = (W - L.cols * L.w) / 2;
  const top = (H - L.rows * L.h) / 2;
  // a hair shorter than the paper, so rounding never spills onto an empty page
  const viewH = r(H * 0.99);
  const pages: string[] = [];
  for (let i = 0; i < labels.length; i += perPage) {
    const body = labels
      .slice(i, i + perPage)
      .map((inner, n) => {
        const x = r(left + (n % L.cols) * L.w);
        const y = r(top + Math.floor(n / L.cols) * L.h);
        return `<g transform="translate(${x} ${y})">${inner}</g>`;
      })
      .join("");
    pages.push(`<div class="pg"><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${viewH}">${body}</svg></div>`);
  }
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>FashionTally labels</title><style>
    @page { size: ${L.sheet ? "A4" : `${W}mm ${H}mm`}; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    .pg { width: 100%; overflow: hidden; page-break-after: always; break-after: page; }
    .pg:last-child { page-break-after: auto; break-after: auto; }
    svg { display: block; width: 100%; }
  </style></head><body>${pages.join("")}</body></html>`;
  const pt = (mm: number) => Math.round((mm / 25.4) * 72);
  return { html, width: pt(W), height: pt(H), count: labels.length };
}

/** All labels in one picture: a grid with dashed cut lines. Sizes in pixels. */
export function labelsPicture(entries: LabelEntry[], o: LabelOptions) {
  const L = LABEL_LAYOUTS[o.layout];
  const labels = allLabels(entries, o);
  // many labels: about as wide as tall, so they stay sharp
  const square = Math.ceil(Math.sqrt((labels.length * L.h) / L.w));
  const cols = Math.min(labels.length, Math.max(L.sheet ? L.cols : 4, square)) || 1;
  const rows = Math.ceil(labels.length / cols) || 1;
  const gap = 1.5;
  const W = cols * (L.w + gap) + gap;
  const H = rows * (L.h + gap) + gap;
  // about 250 dpi, kept inside what phones allow for one picture
  const px = Math.min(10, 8000 / W, 8000 / H, Math.sqrt(14_000_000 / (W * H)));
  const width = Math.floor(W * px);
  const height = Math.floor(H * px);
  const body = labels
    .map((inner, n) => {
      const x = r(gap + (n % cols) * (L.w + gap));
      const y = r(gap + Math.floor(n / cols) * (L.h + gap));
      return `<g transform="translate(${x} ${y})"><rect width="${L.w}" height="${L.h}" fill="#fff" stroke="#bbb" stroke-width="0.15" stroke-dasharray="1 0.8"/>${inner}</g>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${r(W)} ${r(H)}"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
  return { svg, width, height, count: labels.length };
}
