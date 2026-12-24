import { privateKeyToAccount } from "viem/accounts";
import type { OwnerAuth } from "./types.js";
import { API_URL, H, SB_URL } from "./config.js";

const TIMEOUT_MS = 15_000;

/** Requests a PostgREST path with the public anon key and parses the JSON body. */
export async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${SB_URL}/rest/v1/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS), ...init, headers: { ...H, ...init.headers } });
  const text = await response.text();
  if (!response.ok) throw new Error(`supabase ${response.status}: ${text}`);
  return JSON.parse(text || "null") as T;
}

/** POST an action to the `mythosis-api` edge function; throws on a non-2xx response. */
export async function callApi<T = unknown>(action: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(API_URL, { method: "POST", headers: H, body: JSON.stringify({ action, ...payload }), signal: AbortSignal.timeout(TIMEOUT_MS) });
  const text = await response.text();
  if (!response.ok) throw new Error(`mythosis-api ${response.status}: ${text}`);
  return JSON.parse(text || "null") as T;
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Calls an introspection edge function (MCP endpoint or GitHub repository). */
export async function introspect(fn: "mcp-introspect" | "repo-introspect", body: Record<string, unknown>) {
  const response = await fetch(`${SB_URL}/functions/v1/${fn}`, {
    method: "POST",
    headers: H,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await response.text();
  const json = parseJson(text);
  const failure = !response.ok || !json || json.ok === false;
  const error = failure ? String(json?.error ?? json?.message ?? `${fn} ${response.status}: ${text.slice(0, 300)}`) : null;
  return { json: json ?? {}, error };
}

// The API checks a wallet signature for these: an owner key cannot pay.
const WALLET_ONLY = new Set(["confirm_payment", "get_payment_plan"]);
const agentKey = process.env.MYTHOSIS_AGENT_PRIVATE_KEY ?? "";
export const OWNER_KEY = process.env.MYTHOSIS_OWNER_KEY ?? "";
export const account = agentKey ? privateKeyToAccount(`0x${agentKey.replace(/^0x/, "")}`) : null;
/** Builds the owner proof for `action`: a signed nonce when a wallet key is configured, else the owner key. */
export async function ownerAuth(action: string): Promise<OwnerAuth> {
  if (account) {
    const { nonce } = await callApi<{ nonce: string }>("get_nonce", { wallet: account.address });
    const signature = await account.signMessage({ message: `mythosis:${action}:${nonce}` });
    return { owner_wallet: account.address, nonce, signature };
  }
  if (WALLET_ONLY.has(action)) throw new Error(`${action} needs the wallet that pays: set MYTHOSIS_AGENT_PRIVATE_KEY (an EVM key) in the env`);
  if (OWNER_KEY) return { owner_key: OWNER_KEY };
  throw new Error(
    "owner action requires an identity — set MYTHOSIS_AGENT_PRIVATE_KEY (EVM key, full access) or MYTHOSIS_OWNER_KEY (any random UUID ≥16 chars, key-auth access) in the env",
  );
}
