export const ACTIVE_BUSINESS_COOKIE = "bizmate_active_business_id";

/** Shared content-entry motion values used by web, desktop, and mobile clients. */
export const UI_MOTION = {
  entranceDurationMs: 360,
  entranceOffsetPx: 10,
} as const;

export const BUSINESS_TYPES = [
  "Retail / Grocery Shop",
  "Food & Beverage / Cafe",
  "Wholesale & Distribution",
  "Services & Repairs",
  "Pharmacy / Healthcare",
  "Apparel & Textiles",
  "E-commerce & Online Store",
  "Salon & Personal Care",
  "Hardware & Construction",
  "Other Small Business",
] as const;

export const SUPPORTED_CURRENCIES = [
  { code: "LKR", label: "LKR — Sri Lankan Rupee" },
  { code: "USD", label: "USD — US Dollar" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "GBP", label: "GBP — British Pound" },
  { code: "INR", label: "INR — Indian Rupee" },
  { code: "SGD", label: "SGD — Singapore Dollar" },
  { code: "AUD", label: "AUD — Australian Dollar" },
] as const;
