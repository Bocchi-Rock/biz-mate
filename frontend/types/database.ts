export type TransactionType = "sale" | "expense";

export const SALE_CATEGORIES = [
  "Product Sales",
  "Service Revenue",
  "Other Income",
] as const;

export const EXPENSE_CATEGORIES = [
  "Stock Purchase",
  "Rent",
  "Electricity",
  "Transport",
  "Salaries",
  "Other Expenses",
] as const;

export type SaleCategory = (typeof SALE_CATEGORIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type TransactionCategory = SaleCategory | ExpenseCategory | string;

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
}

export interface Business {
  id: string;
  owner_id: string;
  business_name: string;
  business_type: string;
  currency: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  business_id: string;
  transaction_type: TransactionType;
  /** Stored as PostgreSQL NUMERIC(14,2); serialized as string to preserve Decimal precision. */
  amount: string;
  description: string;
  category: TransactionCategory;
  transaction_date: string;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  business_id: string;
  transaction_id: string | null;
  file_path: string;
  document_type: string;
  created_at: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  timestamp: string;
  supabase_configured: boolean;
}
