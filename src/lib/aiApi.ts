/**
 * FashionTally AI assistant — calls to the backend (/api/ai/*). Same backend as the website.
 * Unlike apiFetch, errors keep the backend's `code` and `usage` (daily limit, not set up…).
 */
import { API_BASE_URL, apiFetch, expireSession, getStoredToken, isTokenExpired } from "./apiClient";

export type AiUsage = { used: number; limit: number; remaining: number; canReset?: boolean };

export type AiAction = {
  id: string;
  kind: string;
  title: string;
  lines: [string, string][];
  requests: { method: "POST" | "PUT"; path: string; body: unknown }[];
  status: "pending" | "done" | "failed" | "cancelled";
  error?: string;
};

export type AiMessage = {
  role: "user" | "assistant" | "note";
  content: string;
  actions?: AiAction[];
};

export class AiError extends Error {
  code?: string;
  usage?: AiUsage;
  constructor(message: string, code?: string, usage?: AiUsage) {
    super(message);
    this.code = code;
    this.usage = usage;
  }
}

async function aiFetch<T>(path: string, body?: unknown): Promise<T> {
  const token = await getStoredToken();
  if (token && isTokenExpired(token)) {
    await expireSession();
    throw new AiError("Your session has expired. Please sign in again.");
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    if (res.status === 401 && /token/i.test(String(data.error))) await expireSession();
    throw new AiError(data.error || "Something went wrong. Please try again.", data.code, data.usage);
  }
  return data.data as T;
}

export const getAiChat = () =>
  aiFetch<{ chatId: string | null; messages: AiMessage[]; usage: AiUsage }>("/ai/chat");

export const sendAiMessage = (message: string, chatId: string | null) =>
  aiFetch<{
    chatId: string;
    reply: string;
    actions?: AiAction[];
    newChat: boolean;
    carriedOver: string;
    usage: AiUsage;
  }>("/ai/chat", { message, chatId });

export const startNewAiChat = () => aiFetch<{ chatId: null }>("/ai/chat/new", {});

export const reportAiAction = (chatId: string | null, actionId: string, status: string, error?: string) =>
  aiFetch("/ai/chat/action", { chatId, actionId, status, error }).catch(() => {});

export const resetAiUsage = () => aiFetch<AiUsage>("/ai/usage/reset", {});

/** Record endpoints a confirmed AI change may use: create / edit only, never delete. */
const ACTION_PATH = /^\/api\/(client|order|appointment|inventory|measurement|invoice)\/(create|edit\/[^/]+)$/;

export const actionIsAllowed = (a: AiAction) =>
  a.requests.length > 0 && a.requests.every((r) => (r.method === "POST" || r.method === "PUT") && ACTION_PATH.test(r.path));

/** Runs a confirmed change through the normal endpoints (same checks as the forms). */
export async function runAiAction(a: AiAction) {
  for (const r of a.requests) {
    // the backend sends "/api/client/create"; apiFetch already adds ".../api"
    await apiFetch(r.path.replace(/^\/api/, ""), { method: r.method, body: JSON.stringify(r.body) });
  }
}
