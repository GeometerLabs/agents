export type GuardService = "razorpay" | "whatsapp" | "calendar" | "upi" | "own-api" | (string & {});
export interface GuardDecisionBody {
    decision?: string;
    code?: string;
    reason_code?: string;
    sent?: string;
    retry?: string;
    reason?: string;
    detail?: {
        approval?: string | null;
        status?: string;
        expires_at_ms?: number | string | null;
        until_ms?: number | string | null;
        resets_at_ms?: number | string | null;
        limit?: string;
        window_seconds?: number;
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
export interface GuardErrorInfo {
    status: number;
    service: string;
    path: string;
    code: string;
    reasonCode?: string;
    reason: string;
    guard?: GuardDecisionBody;
    approval?: string;
    receipt?: string;
    untilMs?: number;
    resetsAtMs?: number;
}
export declare class GuardError extends Error {
    readonly status: number;
    readonly service: string;
    readonly path: string;
    readonly code: string;
    readonly reasonCode?: string;
    readonly guard?: GuardDecisionBody;
    readonly approval?: string;
    readonly receipt?: string;
    constructor(message: string, info: GuardErrorInfo);
}
/** Thrown on HTTP 403 when a policy rule or named approver denies a call. Check `deniedByApprover` to distinguish human denial. */
export declare class GuardDeniedError extends GuardError {
    readonly deniedByApprover: boolean;
    readonly untilMs?: number;
    readonly resetsAtMs?: number;
    constructor(message: string, info: GuardErrorInfo & {
        deniedByApprover: boolean;
    });
}
/**
 * Thrown on HTTP 504 (`guard-outcome: unknown` / `code: outcome_unknown`) or an unknown-outcome 202 hold (`approval: null`).
 * Callers MUST NOT blindly retry: the upstream side effect may have already happened.
 */
export declare class GuardOutcomeUnknownError extends GuardError {
    readonly retryable = false;
    constructor(message: string, info: GuardErrorInfo);
}
/** Thrown when a held approval reaches `expires_at_ms` without a decision. No request is ever sent after `expires_at_ms`. */
export declare class GuardApprovalExpiredError extends GuardError {
    readonly expiresAtMs: number;
    constructor(message: string, info: GuardErrorInfo & {
        expiresAtMs: number;
    });
}
/** Thrown when Guard returns 401 Unauthorized even after reloading `credentials.env`. */
export declare class GuardAuthError extends GuardError {
    constructor(message: string, info: GuardErrorInfo);
}
/** Thrown on HTTP 409 conflict (e.g. duplicate intent with different parameters or already_done). */
export declare class GuardConflictError extends GuardError {
    constructor(message: string, info: GuardErrorInfo);
}
export interface ParsedCredentialsEnv {
    urls: Record<string, string>;
    tokens: Record<string, string>;
    sharedToken?: string;
}
/** Parse a `credentials.env` file written by `geometer agent add` / `geometer agent rotate`. */
export declare function parseCredentialsEnv(text: string): ParsedCredentialsEnv;
/** Read and parse a `credentials.env` file from disk. */
export declare function loadCredentialsEnv(filePath: string): ParsedCredentialsEnv;
export interface HeldNotice {
    service: string;
    path: string;
    approval: string;
    expiresAtMs: number;
    receipt?: string;
    reason?: string;
}
export interface GuardClientOptions {
    /** Path to `secrets/agents/<name>/credentials.env` (defaults to `process.env.GEOMETER_CREDENTIALS_FILE`). */
    credentialsFile?: string;
    /** Optional server base URL (e.g. `https://guard.example.com`), combined with `agent` to route `/g/<agent>/<service>`. */
    serverBaseUrl?: string;
    /** Optional agent name for `/g/<agent>/<service>` routing when `serverBaseUrl` is set. */
    agent?: string;
    /** Explicit per-service base URLs (override `credentials.env` and `serverBaseUrl`). */
    baseUrls?: Record<string, string>;
    /** Explicit per-service bearer tokens (override `credentials.env`). */
    tokens?: Record<string, string>;
    /** Explicit fallback shared bearer token. */
    sharedToken?: string;
    /** Optional environment record (defaults to `process.env`) for `GEOMETER_<KIND>_URL` / `GEOMETER_<KIND>_CREDENTIAL`. */
    env?: Record<string, string | undefined>;
    /** Custom `fetch` implementation (for testing or custom transports). */
    fetchImpl?: typeof fetch;
    /** Clock function returning epoch milliseconds (for testing). */
    now?: () => number;
    /** Sleep function (for testing). */
    sleep?: (ms: number) => Promise<void>;
    /** Default polling interval while waiting on a 202 approval (default: 2000ms). */
    pollIntervalMs?: number;
    /** Stop polling this many milliseconds before `expires_at_ms` so we never send after expiry (default: 1500ms). */
    expiryBufferMs?: number;
    /** Default timeout per HTTP request in milliseconds (default: 20_000ms). */
    timeoutMs?: number;
}
export interface GuardCallOptions {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    headers?: Record<string, string>;
    /** Optional receipt / correlation id passed alongside the call and echoed in held notices and results. */
    receipt?: string;
    /** Wait and poll automatically on HTTP 202 until approved, denied, or expired (default: true). */
    waitForApproval?: boolean;
    /** Override polling interval in ms for this call. */
    pollIntervalMs?: number;
    /** Override expiry safety margin in ms for this call. */
    expiryBufferMs?: number;
    /** Called once when Guard initially holds a call (HTTP 202). */
    onHeld?: (notice: HeldNotice) => void | Promise<void>;
    /** Optional AbortSignal to cancel waiting or in-flight requests. */
    signal?: AbortSignal;
}
export interface GuardResponse<T = unknown> {
    status: number;
    ok: boolean;
    held: boolean;
    replayed: boolean;
    data: T;
    headers: Headers;
    approval?: string;
    expiresAtMs?: number;
    receipt?: string;
}
/** Build the default Guard route URL `/g/<agent>/<service>`. */
export declare function guardServiceUrl(serverBaseUrl: string, agent: string, service: GuardService): string;
export declare class GuardClient {
    private readonly credentialsFile?;
    private readonly serverBaseUrl?;
    private readonly agent?;
    private readonly explicitUrls;
    private readonly explicitTokens;
    private readonly explicitSharedToken?;
    private readonly env;
    private readonly fetchImpl;
    private readonly now;
    private readonly sleepFn?;
    private readonly pollIntervalMs;
    private readonly expiryBufferMs;
    private readonly timeoutMs;
    private cachedFileMtimeMs;
    private cachedFileCreds;
    constructor(options?: GuardClientOptions);
    /** Reload `credentials.env` if its mtime changed or when forced (e.g. after a 401 during key rotation). */
    reloadCredentials(force?: boolean): ParsedCredentialsEnv;
    /** Resolve the base URL for a Guard service (explicit baseUrls > credentials.env > env vars > serverBaseUrl + agent). */
    resolveBaseUrl(service: GuardService): string;
    /** Resolve the bearer token for a Guard service (explicit tokens > credentials.env > env vars > shared fallback). */
    resolveToken(service: GuardService, forceReload?: boolean): string;
    /** Call a Guard-protected service path with automatic 401 rotation reload, 202 approval polling, and fail-closed 403/504 handling. */
    call<T = unknown>(service: GuardService, path: string, options?: GuardCallOptions): Promise<GuardResponse<T>>;
    /** Convenience helper for `/g/<agent>/razorpay` calls. */
    razorpay<T = unknown>(path: string, options?: GuardCallOptions): Promise<GuardResponse<T>>;
    /** Convenience helper for `/g/<agent>/whatsapp` calls. */
    whatsapp<T = unknown>(path: string, options?: GuardCallOptions): Promise<GuardResponse<T>>;
    /** Convenience helper for `/g/<agent>/calendar` calls. */
    calendar<T = unknown>(path: string, options?: GuardCallOptions): Promise<GuardResponse<T>>;
}
export declare function createGuardClient(options?: GuardClientOptions): GuardClient;
