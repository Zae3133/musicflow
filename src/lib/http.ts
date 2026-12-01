import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ConnectorError } from "@/lib/connectors/types";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function jsonError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }
  if (error instanceof ConnectorError) {
    const status =
      error.code === "AUTH_REQUIRED" || error.code === "AUTH_EXPIRED"
        ? 401
        : error.code === "RATE_LIMITED"
          ? 429
          : error.code === "NOT_CONFIGURED" ||
              error.code === "PLATFORM_UNSUPPORTED" ||
              error.code === "MUSICKIT_REQUIRED"
            ? 400
            : 502;
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Données invalides.",
        code: "VALIDATION_ERROR",
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 422 },
    );
  }
  console.error("[api] unhandled error", error);
  return NextResponse.json(
    { error: "Une erreur interne est survenue.", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ApiError(400, "Corps de requête JSON invalide.");
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function fetchJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 15000, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...rest, signal: controller.signal });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new ApiError(
        response.status === 429 ? 429 : 502,
        `Le service musical a répondu ${response.status}. ${body.slice(0, 200)}`.trim(),
        "UPSTREAM_ERROR",
      );
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
