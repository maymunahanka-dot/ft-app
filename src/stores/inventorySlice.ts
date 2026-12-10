import { create } from "zustand";
import { apiFetch } from "../lib/apiClient";
import { newItemCode } from "../lib/itemCodes";
import { InventoryItem, InventoryStatus } from "../types/inventory";
import { readCache, writeCache } from "../utils/storeCache";
import { ShowToastMessage } from "../utils/random";
import { resolveImageUrl } from "../utils/uploadImage";

import { t as tx, tl } from "@/src/i18n";

const CACHE_KEY = "store_inventory";

/** Status for a new quantity, in the wording the item already uses ("low-stock" or the web's "Low Stock") */
const statusFor = (item: InventoryItem, quantity: number) => {
  const reorder = Number(item.reorderPoint ?? item.minStockLevel) || 0;
  const web = quantity <= 0 ? "Out of Stock" : quantity <= reorder ? "Low Stock" : "In Stock";
  const dashed = String(item.status ?? "").includes("-");
  return (dashed ? web.toLowerCase().replace(/ /g, "-") : web) as InventoryStatus;
};

interface InventoryState {
  stocks: InventoryItem[];
  loading: boolean;
  /** true when saved; on failure the reason is already shown in a toast */
  saveInventoryItem(item: InventoryItem): Promise<boolean>;
  getInventoryItemById(id: string): Promise<InventoryItem | null>;
  getInventoryByTailor(tailorId: string): Promise<void>;
  editInventoryItem(itemId: string, updates: Partial<InventoryItem>): Promise<boolean>;
  deleteInventoryItem(itemId: string): Promise<void>;
  /** Saves a few fields without a toast. Throws when it fails. */
  patchItem(itemId: string, updates: Partial<InventoryItem>): Promise<InventoryItem>;
  /** Adds to (or with a minus, takes from) the stock. Throws when it fails or there isn't enough. */
  changeStock(itemId: string, delta: number): Promise<InventoryItem>;
  /** Gives the item a new code and saves it. Throws when it fails. */
  makeItemCode(itemId: string): Promise<InventoryItem>;
  /** Deletes several items; returns the ids that could not be deleted. */
  deleteMany(itemIds: string[]): Promise<string[]>;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  stocks: [],
  loading: false,

  // ─── CREATE ────────────────────────────────────────────────────────────────
  async saveInventoryItem(item) {
    set({ loading: true });
    try {
      const imageUrl = await resolveImageUrl(item.imageUrl, "inventory");
      const res = await apiFetch<{ success: boolean; data: InventoryItem }>(
        "/inventory/create",
        {
          method: "POST",
          body: JSON.stringify({ ...item, imageUrl: imageUrl || "" }),
        },
      );
      const saved = res.data;
      set((state) => ({
        stocks: state.stocks.some((s) => s.id === saved.id)
          ? state.stocks.map((s) => (s.id === saved.id ? saved : s))
          : [saved, ...state.stocks],
      }));
      return true;
    } catch (error: any) {
      console.error("Error saving inventory item:", error);
      ShowToastMessage({ title: error.message ?? tx("auto.failedToSaveItem_a202"), preset: "error", haptic: "error" });
      return false;
    } finally {
      set({ loading: false });
    }
  },

  // ─── GET BY ID ─────────────────────────────────────────────────────────────
  async getInventoryItemById(id) {
    set({ loading: true });
    try {
      // Return from in-memory cache first
      const cached = get().stocks.find((s) => s.id === id);
      if (cached) return cached;

      const res = await apiFetch<{ success: boolean; data: InventoryItem }>(
        `/inventory/get/${encodeURIComponent(id)}`,
      );
      return res.data ?? null;
    } catch (error: any) {
      console.error("Error getting inventory item:", error);
      ShowToastMessage({ title: error.message ?? tx("auto.failedToFetchItem_8380"), preset: "error", haptic: "error" });
      return null;
    } finally {
      set({ loading: false });
    }
  },

  // ─── LIST ──────────────────────────────────────────────────────────────────
  async getInventoryByTailor(_tailorId) {
    // 1. Show cached data immediately if available
    const cached = await readCache<InventoryItem[]>(CACHE_KEY);
    if (cached) set({ stocks: cached });

    // 2. Fetch fresh data (show spinner only when cache is empty)
    if (!cached) set({ loading: true });
    try {
      const res = await apiFetch<{ success: boolean; data: InventoryItem[] }>(
        "/inventory/list",
      );
      // Sort by name ascending to match previous Firestore orderBy("name","asc")
      const sorted = (res.data ?? []).slice().sort((a, b) =>
        (a.name ?? "").localeCompare(b.name ?? ""),
      );
      set({ stocks: sorted });
      await writeCache(CACHE_KEY, sorted);
    } catch (error: any) {
      console.error("Error getting inventory:", error);
      if (!cached) {
        ShowToastMessage({ title: error.message ?? tx("auto.failedToFetchInventory_61ea"), preset: "error", haptic: "error" });
      }
    } finally {
      set({ loading: false });
    }
  },

  // ─── EDIT ──────────────────────────────────────────────────────────────────
  async editInventoryItem(itemId, updates) {
    set({ loading: true });
    try {
      const imageUrl = updates.imageUrl === undefined
        ? undefined
        : await resolveImageUrl(updates.imageUrl, "inventory");
      const res = await apiFetch<{ success: boolean; data: InventoryItem }>(
        `/inventory/edit/${encodeURIComponent(itemId)}`,
        {
          method: "PUT",
          body: JSON.stringify({
            ...updates,
            ...(imageUrl !== undefined ? { imageUrl } : {}),
          }),
        },
      );
      const updated = res.data;
      set((state) => ({
        stocks: state.stocks.map((s) => (s.id === updated.id ? updated : s)),
      }));
      ShowToastMessage({ title: tx("auto.inventoryUpdatedSuccessfully_52cc"), preset: "done", haptic: "success" });
      return true;
    } catch (error: any) {
      console.error("Error updating inventory item:", error);
      ShowToastMessage({ title: error.message ?? tx("auto.updateFailed_4de0"), preset: "error", haptic: "error" });
      return false;
    } finally {
      set({ loading: false });
    }
  },

  // ─── DELETE ────────────────────────────────────────────────────────────────
  async deleteInventoryItem(itemId) {
    set({ loading: true });
    try {
      await apiFetch(`/inventory/delete/${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      });
      set((state) => ({
        stocks: state.stocks.filter((s) => s.id !== itemId),
      }));
    } catch (error: any) {
      console.error("Error deleting inventory item:", error);
      ShowToastMessage({ title: error.message ?? tx("auto.failedToDeleteItem_f478"), preset: "error", haptic: "error" });
    } finally {
      set({ loading: false });
    }
  },

  // ─── QUICK SAVES (Smart Scan, labels, multi-select) ────────────────────────
  async patchItem(itemId, updates) {
    const res = await apiFetch<{ success: boolean; data: InventoryItem }>(
      `/inventory/edit/${encodeURIComponent(itemId)}`,
      { method: "PUT", body: JSON.stringify(updates) },
    );
    set((state) => ({ stocks: state.stocks.map((s) => (s.id === itemId ? { ...s, ...res.data } : s)) }));
    writeCache(CACHE_KEY, get().stocks).catch(() => {});
    return res.data;
  },

  async changeStock(itemId, delta) {
    // Read the stock first: it may have changed on another phone or on the web
    const { data: item } = await apiFetch<{ success: boolean; data: InventoryItem }>(
      `/inventory/get/${encodeURIComponent(itemId)}`,
    );
    const have = Number(item.quantity) || 0;
    if (have + delta < 0) {
      set((state) => ({ stocks: state.stocks.map((s) => (s.id === itemId ? { ...s, ...item } : s)) }));
      throw new Error(`${tl("Not enough stock")}. ${tl("Available")}: ${have}`);
    }
    const quantity = have + delta;
    return get().patchItem(itemId, { quantity, status: statusFor(item, quantity) });
  },

  async makeItemCode(itemId) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await get().patchItem(itemId, { barcode: newItemCode() });
      } catch (error: any) {
        // by rare chance another item has that code: try a new one
        if (attempt >= 3 || !/already used/i.test(String(error?.message))) throw error;
      }
    }
  },

  async deleteMany(itemIds) {
    const failed: string[] = [];
    for (const id of itemIds) {
      try {
        await apiFetch(`/inventory/delete/${encodeURIComponent(id)}`, { method: "DELETE" });
        set((state) => ({ stocks: state.stocks.filter((s) => s.id !== id) }));
      } catch (error: any) {
        console.warn("Could not delete item:", error?.message ?? error);
        failed.push(id);
      }
    }
    writeCache(CACHE_KEY, get().stocks).catch(() => {});
    return failed;
  },
}));
