import { createBizMateApiClient, formatMoney } from "@bizmate/shared";

export function getApiBaseUrl(): string {
  const raw = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:8000").trim();
  return raw.replace(/\/+$/, "");
}

export { formatMoney };

export const api = createBizMateApiClient({ getBaseUrl: getApiBaseUrl });
