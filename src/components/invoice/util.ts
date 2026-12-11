import { generateInvoiceId } from "@/src/lib/invoice";
import { formatForeign, formatNaira, peekNgnPerUnit } from "@/src/utils/exchangeRate";
import { useUserStore } from "@/src/stores/userSlice";
import { InvoiceData } from "@/src/types/Invoice";

import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

/** Firestore-style timestamp (old records may still hold { seconds, nanoseconds } or a toDate()) */
type Timestamp = { toDate(): Date };
const isTimestamp = (v: any): v is Timestamp => !!v && typeof v === "object" && typeof v.toDate === "function";

import { dateLocale } from "@/src/i18n/dateLocale";
import { tl } from "@/src/i18n";
type AnyDate =
  | string
  | number
  | Date
  | Timestamp
  | { seconds: number; nanoseconds: number }
  | undefined
  | null;

// ALWAYS return Date
export const toDate = (input: AnyDate): Date => {
  if (!input) return new Date();

  // Firestore Timestamp instance
  if (isTimestamp(input)) return input.toDate();

  // Firestore plain object
  if (typeof input === "object" && "seconds" in input) {
    return new Date(input.seconds * 1000);
  }

  if (input instanceof Date) return input;

  if (typeof input === "number") return new Date(input);

  if (typeof input === "string") {
    const parsed = new Date(input);
    if (!isNaN(parsed.getTime())) return parsed;
  }

  return new Date();
};

// ALWAYS return ISO

// ALWAYS return display
const toDisplay = (input: AnyDate): string => {
  return new Intl.DateTimeFormat(dateLocale("en-GB"), {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(toDate(input));
};

export const createAndShareInvoice = async (invoice: InvoiceData) => {
  const html = generateInvoiceHTML(invoice);

  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  });

  await Sharing.shareAsync(uri);
};

export function formatFirestoreTimestamp(ts?: {
  seconds: number;
  nanoseconds: number;
}): string {
  if (!ts?.seconds) return "";

  const date = new Date(ts.seconds * 1000);

  return date.toLocaleDateString(dateLocale("en-GB"), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
export function formatFirestoreTimestampToISO(ts?: {
  seconds: number;
  nanoseconds: number;
}): string {
  if (!ts?.seconds) return ts ? String(ts) : new Date().toISOString();

  const date = new Date(ts.seconds * 1000);
  return date.toISOString();
}

export const generateInvoiceHTML = (data: InvoiceData) => {
  const brandSetting = useUserStore.getState().brandSetting;

  const itemsTotal = data.items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.price) || 0), 0);
  const subtotal = Number(data.subtotal) || itemsTotal;
  const discountAmount = Number(data.discountAmount) || 0;
  const taxAmount = Number(data.taxAmount) || 0;
  const total = Number(data.amount) || subtotal - discountAmount + taxAmount;
  // Paid = whole total, Partially Paid = what was entered, Unpaid = nothing
  const amountPaid =
    data.status === "Paid"
      ? total
      : data.status === "Partially Paid"
        ? Math.min(Number(data.amountPaid) || 0, total)
        : 0;
  const balanceDue = Math.max(0, total - amountPaid);
  const notesText = Array.isArray(data.notes) ? data.notes.join("<br/>") : String(data.notes ?? "").trim();

  const formatMoney = (n: number, prefix = "") => {
    const naira = Number(n) || 0;
    const nairaText = formatNaira(naira);
    // One currency only: the Brand currency (Naira if its rate isn't loaded yet)
    const cur = String(brandSetting?.inventoryCurrency || "NGN").toUpperCase();
    const rate = cur !== "NGN" ? peekNgnPerUnit(cur) : null;
    const text = rate ? formatForeign(naira, rate, cur) : nairaText;
    return `<div style="font-weight:700">${prefix}${text}</div>`;
  };

  const invoiceNumber =
    data?.invoiceNumber ?? generateInvoiceId();

  const logoUrl = brandSetting?.logoUrl ?? data.logoUrl ?? "";
  const companyName = brandSetting?.businessName ?? data.businessName ?? "";
  const companyAddress = brandSetting?.businessAddress ?? data.businessAddress ?? "";
  const bankName = brandSetting?.bankName ?? "";
  const accountNumber = brandSetting?.accountNumber ?? "";
  const accountName = brandSetting?.accountName ?? "";
  // Optional second account (Brand details)
  const bankName2 = brandSetting?.bankName2 ?? "";
  const accountNumber2 = brandSetting?.accountNumber2 ?? "";
  const accountName2 = brandSetting?.accountName2 ?? "";
  const hasSecondAccount = Boolean(bankName2 || accountNumber2 || accountName2);
  // Brand main color for the item table header, like the web invoice (dark gray if unset or not a valid color)
  const brandColor = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(brandSetting?.primaryColor || "").trim())
    ? String(brandSetting?.primaryColor).trim()
    : "#1f2937";

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8" />
      <style>
        @page { margin: 16px; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: Arial, sans-serif;
          padding: 28px 32px;
          color: #333;
          font-size: 13px;
          line-height: 1.45;
          background: #fff;
        }

        /* HEADER */
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 24px;
        }
        .logo {
          height: 64px;
          object-fit: contain;
          display: block;
        }
        .invoice-title {
          text-align: right;
        }
        .invoice-title h1 {
          font-size: 38px;
          font-weight: bold;
          margin-bottom: 8px;
          color: #333;
        }
        .invoice-title .invoice-num {
          font-size: 18px;
          font-weight: 600;
        }

        /* BALANCE DUE (top right) */
        .balance-due-header {
          text-align: right;
          margin-bottom: 16px;
        }
        .balance-due-header .label {
          color: #666;
          font-size: 14px;
          margin-bottom: 4px;
        }
        .balance-due-header .amount {
          font-size: 24px;
          font-weight: bold;
        }

        /* COMPANY DETAILS */
        .company-details {
          margin-bottom: 24px;
        }
        .company-details .name {
          font-weight: bold;
          font-size: 14px;
          margin-bottom: 6px;
        }
        .company-details .address-line {
          font-size: 14px;
          color: #333;
          margin-bottom: 4px;
        }

        /* BILL TO + DATES */
        .bill-section {
          display: flex;
          justify-content: space-between;
          margin-bottom: 24px;
        }
        .bill-to .label {
          font-weight: bold;
          font-size: 14px;
          margin-bottom: 8px;
        }
        .bill-to .client-name {
          font-weight: 600;
        }
        .dates {
          text-align: right;
          min-width: 240px;
        }
        .date-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 6px;
          gap: 32px;
        }
        .date-row .date-label { color: #666; }
        .date-row .date-value { font-weight: 600; }

        /* TABLE */
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
        }
        thead tr {
          background-color: ${brandColor};
          color: white;
        }
        th {
          padding: 8px 10px;
          text-align: left;
          font-weight: bold;
        }
        th.right { text-align: right; }
        th.center { text-align: center; }
        td {
          padding: 8px 10px;
          border-bottom: 1px solid #e5e7eb;
        }
        td.right { text-align: right; }
        td.center { text-align: center; }

        /* TOTALS */
        .totals {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          margin-bottom: 20px;
        }
        .totals-row {
          display: flex;
          gap: 64px;
          margin-bottom: 6px;
        }
        .totals-row .totals-label {
          font-weight: 600;
          color: #374151;
        }
        .totals-row .totals-value {
          width: 160px;
          text-align: right;
        }
        .totals-row.grand-total {
          font-size: 18px;
          font-weight: bold;
        }
        .balance-box {
          width: 100%;
          border-top: 2px solid #d1d5db;
          border-bottom: 2px solid #d1d5db;
          padding: 8px 16px;
          display: flex;
          gap: 64px;
          background-color: #f9fafb;
          margin-top: 4px;
        }
        .balance-box .totals-label { font-weight: bold; }
        .balance-box .totals-value { font-weight: bold; }

        /* BANK DETAILS */
        .bank-details {
          padding-top: 14px;
          border-top: 1px solid #d1d5db;
          margin-bottom: 18px;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .bank-details h4 {
          font-weight: bold;
          font-size: 14px;
          margin-bottom: 8px;
        }
        .bank-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
        }
        .bank-item .bank-label {
          font-size: 12px;
          color: #666;
          margin-bottom: 2px;
        }
        .bank-item .bank-value {
          font-size: 14px;
          font-weight: 600;
        }

        /* NOTES */
        .notes {
          margin-bottom: 18px;
        }
        .notes h4 {
          font-weight: bold;
          font-size: 14px;
          margin-bottom: 6px;
        }
        .notes p {
          font-size: 14px;
          white-space: pre-line;
          color: #374151;
        }

        /* TERMS */
        .terms {
          padding-top: 14px;
          border-top: 1px solid #d1d5db;
        }
        .terms h4 {
          font-weight: bold;
          font-size: 14px;
          margin-bottom: 8px;
        }
        .terms p {
          font-size: 14px;
          color: #374151;
        }

        /* POWERED BY */
        .powered-by {
          margin-top: 24px;
          padding-top: 12px;
          border-top: 1px solid #e5e7eb;
          text-align: center;
          font-size: 12px;
          color: #6b7280;
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .powered-by b { color: #16988d; }
      </style>
    </head>
    <body>

      <!-- HEADER: logo left, INVOICE title right -->
      <div class="header">
        <div>
          ${logoUrl ? `<img src="${logoUrl}" class="logo" alt="Logo" />` : ""}
        </div>
        <div class="invoice-title">
          <h1>INVOICE</h1>
          <div class="invoice-num">#${invoiceNumber}</div>
        </div>
      </div>

      <!-- BALANCE DUE (top right, below header) -->
      <div class="balance-due-header">
        <div class="label">${tl("Balance Due")}</div>
        <div class="amount">${formatMoney(balanceDue)}</div>
      </div>

      <!-- COMPANY DETAILS -->
      <div class="company-details">
        <div class="name">${companyName}</div>
        ${companyAddress
          .split("\n")
          .map((line: string) => `<div class="address-line">${line}</div>`)
          .join("")}
      </div>

      <!-- BILL TO & DATES -->
      <div class="bill-section">
        <div class="bill-to">
          <div class="label">Bill To</div>
          <div class="client-name">${data.clientName ?? "—"}</div>
          ${data.clientPhone ? `<div>${data.clientPhone}</div>` : ""}
          ${data.clientEmail ? `<div>${data.clientEmail}</div>` : ""}
        </div>
        <div class="dates">
          <div class="date-row">
            <span class="date-label">Invoice Date :</span>
            <span class="date-value">${toDisplay(data.invoiceDate as any)}</span>
          </div>
          ${data.terms ? `
          <div class="date-row">
            <span class="date-label">Terms :</span>
            <span class="date-value">${data.terms}</span>
          </div>` : ""}
          <div class="date-row">
            <span class="date-label">Due Date :</span>
            <span class="date-value">${toDisplay(data.dueDate as any)}</span>
          </div>
        </div>
      </div>

      <!-- ITEMS TABLE -->
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Item &amp; Description</th>
            <th class="center">Qty</th>
            <th class="right">Rate</th>
            <th class="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${data.items
            .map(
              (item, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${item.description}</td>
              <td class="center">${(Number(item.quantity) || 0).toFixed(2)}</td>
              <td class="right">${formatMoney(Number(item.price) || 0)}</td>
              <td class="right">${formatMoney((Number(item.quantity) || 0) * (Number(item.price) || 0))}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>

      <!-- TOTALS -->
      <div class="totals">
        <div class="totals-row">
          <span class="totals-label">${tl("Sub Total")}</span>
          <span class="totals-value">${formatMoney(subtotal)}</span>
        </div>
        ${
          discountAmount > 0
            ? `<div class="totals-row">
          <span class="totals-label">${tl("Discount")} (${Number(data.discount) || 0}%)</span>
          <span class="totals-value">${formatMoney(discountAmount, "-")}</span>
        </div>`
            : ""
        }
        ${
          taxAmount > 0
            ? `<div class="totals-row">
          <span class="totals-label">${tl("Tax")} (${Number(data.taxRate) || 0}%)</span>
          <span class="totals-value">${formatMoney(taxAmount)}</span>
        </div>`
            : ""
        }
        <div class="totals-row grand-total">
          <span>${tl("Total")}</span>
          <span class="totals-value">${formatMoney(total)}</span>
        </div>
        ${
          amountPaid > 0
            ? `<div class="totals-row">
          <span class="totals-label">${tl("Amount Paid")}</span>
          <span class="totals-value">${formatMoney(amountPaid, "-")}</span>
        </div>`
            : ""
        }
        <div class="balance-box">
          <span class="totals-label">${tl("Balance Due")}</span>
          <span class="totals-value">${formatMoney(balanceDue)}</span>
        </div>
      </div>

      ${
        notesText
          ? `
      <div class="notes">
        <h4>Notes</h4>
        <p>${notesText}</p>
      </div>`
          : ""
      }

      ${
        data.termsAndConditions
          ? `
      <div class="terms">
        <h4>Terms &amp; Conditions</h4>
        <p>${data.termsAndConditions}</p>
      </div>`
          : ""
      }

      ${
        bankName || accountNumber || accountName || hasSecondAccount
          ? `
      <div class="bank-details">
        <h4>Payment Details</h4>
        <div class="bank-grid">
          <div class="bank-item">
            <p class="bank-label">Bank Name</p>
            <p class="bank-value">${bankName || "—"}</p>
          </div>
          <div class="bank-item">
            <p class="bank-label">Account Number</p>
            <p class="bank-value">${accountNumber || "—"}</p>
          </div>
          <div class="bank-item">
            <p class="bank-label">Account Name</p>
            <p class="bank-value">${accountName || "—"}</p>
          </div>
        </div>${
          hasSecondAccount
            ? `
        <div class="bank-grid" style="margin-top:8px;padding-top:8px;border-top:1px solid #e5e7eb;">
          <div class="bank-item">
            <p class="bank-label">Bank Name</p>
            <p class="bank-value">${bankName2 || "—"}</p>
          </div>
          <div class="bank-item">
            <p class="bank-label">Account Number</p>
            <p class="bank-value">${accountNumber2 || "—"}</p>
          </div>
          <div class="bank-item">
            <p class="bank-label">Account Name</p>
            <p class="bank-value">${accountName2 || "—"}</p>
          </div>
        </div>`
            : ""
        }
      </div>`
          : ""
      }

      <div class="powered-by">${tl("Powered by")} <b>FashionTally</b></div>

    </body>
    </html>
  `;
};
