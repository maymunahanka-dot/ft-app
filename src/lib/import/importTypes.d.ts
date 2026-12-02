// Types for importTypes.js (shared import rules, same as the website)
export type ImportField = { key: string; label: string; required?: boolean; type?: string; aliases?: string[] };
export type ImportType = {
  key: "clients" | "inventory" | "orders" | "invoices";
  title: string;
  singular: string;
  groupBy?: string;
  fields: ImportField[];
  template: string[][];
  duplicateLabel: string;
  save: (values: any, ctx: { token?: string; toNaira: (v: any) => number; clients: any[]; existing: any[] }) => Promise<any>;
};
export type ImportRecord = { rows: number[]; values: any; errors: string[]; duplicate: any };
export const IMPORT_TYPES: Record<"clients" | "inventory" | "orders" | "invoices", ImportType>;
export function autoMap(type: ImportType, headers: string[], saved?: Record<string, string>): Record<string, number | null>;
export function buildRecords(type: ImportType, rows: string[][], mapping: Record<string, number | null>, ctx: { existing: any[]; clients: any[] }): ImportRecord[];
export function toCsv(rows: any[][]): string;
export function toDate(v: any): string;
export function toNumber(v: any): number;
