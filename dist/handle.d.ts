import type { Args } from "./tools.js";
export declare const errorMessage: (error: unknown) => string;
/** Runs one MCP tool call and returns its result payload. */
export declare function handle(name: string, a?: Args): Promise<unknown>;
