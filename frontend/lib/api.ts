import type { HealthResponse } from "@/types/database";

/** Return the configured FastAPI backend base URL without trailing slash. */
export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ?? "http://localhost:8000";
  return raw.replace(/\/+$/, "");
}

/** Verify backend connectivity via GET /health. */
export async function checkBackendHealth(): Promise<HealthResponse> {
  const response = await fetch(`${getApiBaseUrl()}/health`, {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Backend health check failed with status ${response.status}`);
  }

  return (await response.json()) as HealthResponse;
}
