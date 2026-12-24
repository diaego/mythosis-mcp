import type { OwnerAuth } from "./types.js";
/** Requests a PostgREST path with the public anon key and parses the JSON body. */
export declare function rest<T>(path: string, init?: RequestInit): Promise<T>;
/** POST an action to the `mythosis-api` edge function; throws on a non-2xx response. */
export declare function callApi<T = unknown>(action: string, payload: Record<string, unknown>): Promise<T>;
/** Calls an introspection edge function (MCP endpoint or GitHub repository). */
export declare function introspect(fn: "mcp-introspect" | "repo-introspect", body: Record<string, unknown>): Promise<{
    json: Record<string, unknown>;
    error: string | null;
}>;
export declare const OWNER_KEY: string;
export declare const account: {
    address: import("viem/accounts").Address;
    nonceManager?: import("viem/accounts").NonceManager | undefined;
    sign: (parameters: {
        hash: import("viem").Hash;
    }) => Promise<import("viem").Hex>;
    signAuthorization: (parameters: import("viem").AuthorizationRequest) => Promise<import("viem/accounts").SignAuthorizationReturnType>;
    signMessage: ({ message }: {
        message: import("viem").SignableMessage;
    }) => Promise<import("viem").Hex>;
    signTransaction: <serializer extends import("viem").SerializeTransactionFn<import("viem").TransactionSerializable> = import("viem").SerializeTransactionFn<import("viem").TransactionSerializable>, transaction extends Parameters<serializer>[0] = Parameters<serializer>[0]>(transaction: transaction, options?: {
        serializer?: serializer | undefined;
    } | undefined) => Promise<import("viem").Hex>;
    signTypedData: <const typedData extends import("abitype").TypedData | Record<string, unknown>, primaryType extends keyof typedData | "EIP712Domain" = keyof typedData>(parameters: import("viem").TypedDataDefinition<typedData, primaryType>) => Promise<import("viem").Hex>;
    publicKey: import("viem").Hex;
    source: "privateKey";
    type: "local";
} | null;
/** Builds the owner proof for `action`: a signed nonce when a wallet key is configured, else the owner key. */
export declare function ownerAuth(action: string): Promise<OwnerAuth>;
