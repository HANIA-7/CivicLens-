"use client";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const DEFAULT_TIMEOUT_MS = 30_000;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  formData?: FormData;
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  if (options.signal) {
    options.signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  try {
    const init: RequestInit = {
      method: options.method ?? "GET",
      signal: controller.signal,
      credentials: "same-origin",
      headers: {},
    };

    if (options.formData) {
      init.body = options.formData; // let the browser set the multipart boundary
    } else if (options.body !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(options.body);
    }

    const response = await fetch(path, init);
    const payload = (await response.json().catch(() => null)) as
      | { data?: T; meta?: Record<string, unknown>; error?: { code: string; message: string; details?: unknown } }
      | null;

    // An expired session sends the person back to sign in, then returns them
    // to the page they were on.
    if (response.status === 401 && typeof window !== "undefined") {
      const here = `${window.location.pathname}${window.location.search}`;
      if (!window.location.pathname.startsWith("/login")) {
        window.location.replace(`/login?next=${encodeURIComponent(here)}`);
      }
    }

    if (!response.ok || !payload || payload.error) {
      const error = payload?.error;
      throw new ApiClientError(
        error?.message ?? `Request failed with status ${response.status}`,
        error?.code ?? "REQUEST_FAILED",
        response.status,
        error?.details,
      );
    }

    return (payload.data as T) ?? (null as T);
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiClientError("The request took too long. Please try again.", "TIMEOUT", 408);
    }
    throw new ApiClientError(
      "Could not reach the server. Check your connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  } finally {
    clearTimeout(timeout);
  }
}

export interface PagedResponse<T> {
  items: T[];
  meta?: Record<string, unknown>;
}

async function requestPaged<T>(path: string): Promise<PagedResponse<T>> {
  const response = await fetch(path, { credentials: "same-origin" });
  const payload = (await response.json().catch(() => null)) as
    | { data?: T[]; meta?: Record<string, unknown>; error?: { code: string; message: string } }
    | null;

  if (!response.ok || !payload || payload.error) {
    throw new ApiClientError(
      payload?.error?.message ?? "Could not load data",
      payload?.error?.code ?? "REQUEST_FAILED",
      response.status,
    );
  }
  return { items: payload.data ?? [], meta: payload.meta };
}

export const api = {
  request,
  requestPaged,
  get: <T>(path: string, timeoutMs?: number) => request<T>(path, { timeoutMs }),
  post: <T>(path: string, body?: unknown, timeoutMs?: number) =>
    request<T>(path, { method: "POST", body, timeoutMs }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  upload: <T>(path: string, formData: FormData, timeoutMs = 60_000) =>
    request<T>(path, { method: "POST", formData, timeoutMs }),
};
