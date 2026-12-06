import { createBizMateApiClient, formatMoney } from "@bizmate/shared";

export function getApiBaseUrl(): string {
  const raw =
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ??
    "http://localhost:8000";
  return raw.replace(/\/+$/, "");
}

export { formatMoney };

export const api = createBizMateApiClient({ getBaseUrl: getApiBaseUrl });
