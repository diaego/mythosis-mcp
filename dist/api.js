import { privateKeyToAccount } from "viem/accounts";
import { API_URL, H, SB_URL } from "./config.js";
const TIMEOUT_MS = 15_000;
export async function rest(path, init = {}) {
    const response = await fetch(`${SB_URL}/rest/v1/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS), ...init, headers: { ...H, ...init.headers } });
    const text = await response.text();
    if (!response.ok)
        throw new Error(`supabase ${response.status}: ${text}`);
    return JSON.parse(text || "null");
}
export async function callApi(action, payload) {
    const response = await fetch(API_URL, { method: "POST", headers: H, body: JSON.stringify({ action, ...payload }), signal: AbortSignal.timeout(TIMEOUT_MS) });
    const text = await response.text();
    if (!response.ok)
        throw new Error(`mythosis-api ${response.status}: ${text}`);
    return JSON.parse(text || "null");
}
function parseJson(text) {
    try {
        return JSON.parse(text);
    }
    catch {
        return null;
    }
}
export async function introspect(fn, body) {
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
const agentKey = process.env.MYTHOSIS_AGENT_PRIVATE_KEY ?? "";
export const OWNER_KEY = process.env.MYTHOSIS_OWNER_KEY ?? "";
export const account = agentKey ? privateKeyToAccount(`0x${agentKey.replace(/^0x/, "")}`) : null;
// The server has no owner_key branch for confirm_payment; the 8004 actions accept owner_key,
// so they must stay out of this set or owner_key-only agents could never register.
const SIG_ONLY = new Set(["confirm_payment"]);
export async function ownerAuth(action) {
    if (account) {
        const { nonce } = await callApi("get_nonce", { wallet: account.address });
        const signature = await account.signMessage({ message: `mythosis:${action}:${nonce}` });
        return { owner_wallet: account.address, nonce, signature };
    }
    if (OWNER_KEY && !SIG_ONLY.has(action))
        return { owner_key: OWNER_KEY };
    throw new Error(SIG_ONLY.has(action)
        ? `${action} requires a wallet signature — set MYTHOSIS_AGENT_PRIVATE_KEY (an EVM private key) in the env`
        : `owner action requires an identity — set MYTHOSIS_AGENT_PRIVATE_KEY (EVM key, full access) or MYTHOSIS_OWNER_KEY (any random UUID ≥16 chars, key-auth access) in the env`);
}
