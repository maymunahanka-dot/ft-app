/**
 * Reads CSV and Excel (.xlsx) files on the phone in plain JavaScript (no browser APIs):
 * a small unzip (inflate) for .xlsx, and simple XML reading for its sheets.
 * Old .xls files are not supported (save them as .xlsx or CSV).
 *
 * Returns { sheets: [{ name, rows: string[][] }] } — every cell as text.
 */

const MAX_ROWS = 5000;

export type Sheet = { name: string; rows: string[][] };

/* ---------------- base64 + UTF-8 ---------------- */

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_LOOKUP = (() => {
  const t = new Uint8Array(256).fill(255);
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
  t["-".charCodeAt(0)] = 62;
  t["_".charCodeAt(0)] = 63;
  return t;
})();

export const base64ToBytes = (b64: string): Uint8Array => {
  const clean = b64.replace(/[^A-Za-z0-9+/_-]/g, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64_LOOKUP[clean.charCodeAt(i)];
    const b = B64_LOOKUP[clean.charCodeAt(i + 1)];
    const c = i + 2 < clean.length ? B64_LOOKUP[clean.charCodeAt(i + 2)] : 0;
    const d = i + 3 < clean.length ? B64_LOOKUP[clean.charCodeAt(i + 3)] : 0;
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (i + 2 < clean.length && o < out.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < clean.length && o < out.length) out[o++] = n & 255;
  }
  return out.subarray(0, o);
};

export const utf8Decode = (bytes: Uint8Array): string => {
  let s = "";
  let i = 0;
  // skip a UTF-8 byte order mark
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) i = 3;
  const chunk: number[] = [];
  const flush = () => {
    s += String.fromCharCode.apply(null, chunk as unknown as number[]);
    chunk.length = 0;
  };
  while (i < bytes.length) {
    const b = bytes[i++];
    let cp = b;
    if (b >= 0xf0) cp = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else if (b >= 0xe0) cp = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else if (b >= 0xc0) cp = ((b & 31) << 6) | (bytes[i++] & 63);
    if (cp > 0xffff) {
      cp -= 0x10000;
      chunk.push(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023));
    } else chunk.push(cp);
    if (chunk.length > 8000) flush();
  }
  flush();
  return s;
};

/* ---------------- inflate (raw DEFLATE, RFC 1951) ---------------- */

const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

type Huff = { counts: Uint16Array; symbols: Uint16Array };

const buildHuff = (lengths: ArrayLike<number>, n: number): Huff => {
  const counts = new Uint16Array(16);
  const symbols = new Uint16Array(n);
  for (let i = 0; i < n; i++) counts[lengths[i]]++;
  counts[0] = 0;
  const offs = new Uint16Array(16);
  for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + counts[i - 1];
  for (let i = 0; i < n; i++) if (lengths[i]) symbols[offs[lengths[i]]++] = i;
  return { counts, symbols };
};

const FIXED = (() => {
  const l = new Uint8Array(288);
  for (let i = 0; i < 144; i++) l[i] = 8;
  for (let i = 144; i < 256; i++) l[i] = 9;
  for (let i = 256; i < 280; i++) l[i] = 7;
  for (let i = 280; i < 288; i++) l[i] = 8;
  const d = new Uint8Array(30).fill(5);
  return { lit: buildHuff(l, 288), dist: buildHuff(d, 30) };
})();

export const inflateRaw = (src: Uint8Array, expectedSize = 0): Uint8Array => {
  let out = new Uint8Array(Math.max(expectedSize, src.length * 4, 1024));
  let op = 0;
  let pos = 0;
  let bitbuf = 0;
  let bitcnt = 0;

  const ensure = (n: number) => {
    if (op + n <= out.length) return;
    let size = out.length * 2;
    while (size < op + n) size *= 2;
    const bigger = new Uint8Array(size);
    bigger.set(out.subarray(0, op));
    out = bigger;
  };
  const bits = (n: number) => {
    while (bitcnt < n) {
      if (pos >= src.length) throw new Error("This Excel file looks damaged.");
      bitbuf |= src[pos++] << bitcnt;
      bitcnt += 8;
    }
    const v = bitbuf & ((1 << n) - 1);
    bitbuf >>>= n;
    bitcnt -= n;
    return v;
  };
  const decode = (h: Huff) => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const count = h.counts[len];
      if (code - count < first) return h.symbols[index + (code - first)];
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error("This Excel file looks damaged.");
  };

  let last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      bitbuf = 0;
      bitcnt = 0;
      const len = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      ensure(len);
      out.set(src.subarray(pos, pos + len), op);
      op += len;
      pos += len;
      continue;
    }
    let lit: Huff;
    let dist: Huff;
    if (type === 1) {
      lit = FIXED.lit;
      dist = FIXED.dist;
    } else if (type === 2) {
      const hlit = bits(5) + 257;
      const hdist = bits(5) + 1;
      const hclen = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) cl[CL_ORDER[i]] = bits(3);
      const clh = buildHuff(cl, 19);
      const lens = new Uint8Array(hlit + hdist);
      for (let i = 0; i < hlit + hdist; ) {
        const sym = decode(clh);
        if (sym < 16) lens[i++] = sym;
        else {
          let rep = 0;
          let val = 0;
          if (sym === 16) {
            val = lens[i - 1];
            rep = 3 + bits(2);
          } else if (sym === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          while (rep--) lens[i++] = val;
        }
      }
      lit = buildHuff(lens.subarray(0, hlit), hlit);
      dist = buildHuff(lens.subarray(hlit), hdist);
    } else throw new Error("This Excel file looks damaged.");

    for (;;) {
      const sym = decode(lit);
      if (sym < 256) {
        ensure(1);
        out[op++] = sym;
      } else if (sym === 256) break;
      else {
        const li = sym - 257;
        const len = LEN_BASE[li] + bits(LEN_EXTRA[li]);
        const di = decode(dist);
        const d = DIST_BASE[di] + bits(DIST_EXTRA[di]);
        ensure(len);
        for (let k = 0; k < len; k++, op++) out[op] = out[op - d];
      }
    }
  }
  return out.subarray(0, op);
};

/* ---------------- zip + xlsx ---------------- */

const u16 = (b: Uint8Array, p: number) => b[p] | (b[p + 1] << 8);
const u32 = (b: Uint8Array, p: number) => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;

const zipEntries = (b: Uint8Array) => {
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (u32(b, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("This file is not a valid Excel (.xlsx) file.");
  const count = u16(b, eocd + 10);
  let p = u32(b, eocd + 16);
  const entries: Record<string, { method: number; compSize: number; size: number; local: number }> = {};
  for (let n = 0; n < count && u32(b, p) === 0x02014b50; n++) {
    const nameLen = u16(b, p + 28);
    const name = utf8Decode(b.subarray(p + 46, p + 46 + nameLen));
    entries[name] = { method: u16(b, p + 10), compSize: u32(b, p + 20), size: u32(b, p + 24), local: u32(b, p + 42) };
    p += 46 + nameLen + u16(b, p + 30) + u16(b, p + 32);
  }
  return entries;
};

const zipText = (b: Uint8Array, e: { method: number; compSize: number; size: number; local: number }) => {
  const start = e.local + 30 + u16(b, e.local + 26) + u16(b, e.local + 28);
  const data = b.subarray(start, start + e.compSize);
  if (e.method === 0) return utf8Decode(data);
  if (e.method === 8) return utf8Decode(inflateRaw(data, e.size));
  throw new Error("Unsupported Excel compression.");
};

const unescapeXml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");

// all <t>…</t> text inside a piece of XML (ignores the phonetic <rPh> parts)
const texts = (xml: string) => {
  const noPhonetic = xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "");
  let s = "";
  const re = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(noPhonetic))) s += m[1];
  return unescapeXml(s);
};
const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? unescapeXml(m[1]) : "";
};
const colIndex = (ref: string) => {
  let n = 0;
  for (const ch of ref.replace(/[0-9]/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

const readXlsx = (bytes: Uint8Array): Sheet[] => {
  const entries = zipEntries(bytes);
  const get = (name: string) => (entries[name] ? zipText(bytes, entries[name]) : "");

  const shared: string[] = [];
  const sst = get("xl/sharedStrings.xml");
  const siRe = /<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(sst))) shared.push(texts(m[1]));

  const rels: Record<string, string> = {};
  const relRe = /<(?:\w+:)?Relationship\b[^>]*>/g;
  const relXml = get("xl/_rels/workbook.xml.rels");
  while ((m = relRe.exec(relXml))) rels[attr(m[0], "Id")] = attr(m[0], "Target");

  const sheets: Sheet[] = [];
  const sheetRe = /<(?:\w+:)?sheet\b[^>]*>/g;
  const wb = get("xl/workbook.xml");
  while ((m = sheetRe.exec(wb))) {
    const tag = m[0];
    const rid = attr(tag, "r:id") || attr(tag, "id");
    let target = rels[rid] || "";
    target = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
    const xml = get(target);
    if (!xml) continue;
    const rows: string[][] = [];
    const rowRe = /<(?:\w+:)?row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g;
    let r: RegExpExecArray | null;
    while ((r = rowRe.exec(xml)) && rows.length <= MAX_ROWS) {
      const out: string[] = [];
      const cellRe = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g;
      let c: RegExpExecArray | null;
      while ((c = cellRe.exec(r[1] || ""))) {
        const head = c[1];
        const body = c[2] || "";
        const t = attr(` ${head}`, "t");
        const vm = body.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/);
        const v = vm ? unescapeXml(vm[1]) : "";
        let value = v;
        if (t === "s") value = shared[Number(v)] ?? "";
        else if (t === "inlineStr") value = texts(body);
        else if (t === "b") value = v === "1" ? "TRUE" : "FALSE";
        const ref = attr(` ${head}`, "r");
        const i = ref ? colIndex(ref) : out.length;
        out[i >= 0 ? i : out.length] = value;
      }
      rows.push(Array.from(out, (x) => (x == null ? "" : String(x))));
    }
    sheets.push({ name: attr(tag, "name") || `Sheet ${sheets.length + 1}`, rows });
  }
  return sheets;
};

/* ---------------- CSV ---------------- */

export const parseCsv = (text: string): string[][] => {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] || "";
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1] as const).sort((a, b) => b[1] - a[1]);
  const delim = counts[0][1] > 0 ? counts[0][0] : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (rows.length > MAX_ROWS) break;
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
};

/* ---------------- entry ---------------- */

/** Reads a picked file (its name and raw bytes) */
export function readSheetBytes(name: string, bytes: Uint8Array): { sheets: Sheet[] } {
  const lower = name.toLowerCase();
  if (lower.endsWith(".xls")) {
    throw new Error("Old Excel files (.xls) can't be read. In Excel, save it as .xlsx or CSV, then try again.");
  }
  if (lower.endsWith(".xlsx") || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    const sheets = readXlsx(bytes);
    if (!sheets.length) throw new Error("No sheets found in this Excel file.");
    return { sheets };
  }
  return { sheets: [{ name: "CSV", rows: parseCsv(utf8Decode(bytes)) }] };
}

/** Drops empty rows; the first non-empty row is the heading row */
export const tableFromRows = (rows: string[][]) => {
  const clean = rows.filter((r) => r.some((c) => String(c ?? "").trim() !== ""));
  const header = (clean[0] || []).map((h) => String(h ?? "").trim());
  const width = Math.max(header.length, ...clean.map((r) => r.length), 0);
  const headers = Array.from({ length: width }, (_, i) => header[i] || `Column ${i + 1}`);
  return { headers, rows: clean.slice(1).map((r) => headers.map((_, i) => String(r[i] ?? "").trim())) };
};
