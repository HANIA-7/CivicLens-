import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { logger } from "./logger";

export function ok<T>(data: T, meta?: Record<string, unknown>, init?: ResponseInit) {
  return NextResponse.json(meta ? { data, meta } : { data }, { status: 200, ...init });
}

export function created<T>(data: T, meta?: Record<string, unknown>) {
  return NextResponse.json(meta ? { data, meta } : { data }, { status: 201 });
}

export function failure(code: string, message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: details === undefined ? { code, message } : { code, message, details } },
    { status },
  );
}

/** Maps any thrown value to the API error envelope. Never leaks stack traces. */
export function handleRouteError(error: unknown, context: string) {
  if (error instanceof AppError) {
    return failure(error.code, error.message, error.status, error.details);
  }

  if (error instanceof ZodError) {
    return failure(
      "VALIDATION_ERROR",
      "Some fields are invalid",
      400,
      error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
  }

  logger.error(`Unhandled error in ${context}`, {
    message: error instanceof Error ? error.message : String(error),
  });
  return failure("INTERNAL_ERROR", "Something went wrong. Please try again.", 500);
}

export function paginated<T>(
  items: T[],
  page: number,
  pageSize: number,
  total: number,
  extraMeta?: Record<string, unknown>,
) {
  return ok(items, {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    ...extraMeta,
  });
}
