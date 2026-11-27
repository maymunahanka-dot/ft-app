// Transaction choices, the same as the web (AddTransactionPanel), for both income and expenses.
export const TRANSACTION_CATEGORIES = [
  { label: "Sales", value: "Sales" },
  { label: "Materials", value: "Materials" },
  { label: "Equipment", value: "Equipment" },
  { label: "Marketing", value: "Marketing" },
  { label: "Utilities", value: "Utilities" },
  { label: "Rent", value: "Rent" },
  { label: "Transportation", value: "Transportation" },
  { label: "Other", value: "Other" },
];

// Saved the way the web saves them ("Bank Transfer", not "bank_transfer")
export const PAYMENT_METHODS = [
  { label: "Cash", value: "Cash" },
  { label: "Bank Transfer", value: "Bank Transfer" },
  { label: "Credit Card", value: "Credit Card" },
  { label: "Cheque", value: "Check" },
  { label: "Other", value: "Other" },
];

/** Older mobile records kept a lowercase category or an income "source"; show them like the web list. */
export const categoryOf = (t: any): string => {
  const raw = String(t?.category || t?.source || "").trim();
  if (!raw) return "";
  const hit = TRANSACTION_CATEGORIES.find((c) => c.value.toLowerCase() === raw.toLowerCase());
  return hit ? hit.value : raw.charAt(0).toUpperCase() + raw.slice(1).replace(/_/g, " ");
};

export const paymentLabel = (value?: string) =>
  PAYMENT_METHODS.find((p) => p.value === value)?.label ?? value ?? "";
