/**
 * Identifiers a host can paste into `allowIds`. Matching is exact.
 * The local window is not special: a thin `{ kind: 'user' }` source only
 * contributes that kind plus the session id.
 */
export interface IdentityMessage {
    source?: unknown;
}
export declare function collectIdentifiers(input: {
    sessionId?: unknown;
    messages?: ReadonlyArray<IdentityMessage | null | undefined>;
}): string[];
export declare function matchesAllowList(ids: readonly string[], allowIds: readonly string[]): boolean;
//# sourceMappingURL=identity.d.ts.map