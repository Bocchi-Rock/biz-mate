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
  /** Stored as PostgreSQL NUMERIC(14,2); serialized as 2-decimal string from backend. */
  amount: string;
  description: string;
  category: TransactionCategory;
  transaction_date: string;
  created_at: string;
}

export interface TransactionCreateInput {
  transaction_type: TransactionType;
  amount: string;
  description: string;
  category: string;
  transaction_date: string;
}

export interface TransactionUpdateInput {
  transaction_type?: TransactionType;
  amount?: string;
  description?: string;
  category?: string;
  transaction_date?: string;
}

export interface DailyCashflowPoint {
  date: string;
  sales: string;
  expenses: string;
  operating_result: string;
}

export interface MonthlyCashflowPoint {
  month: string;
  sales: string;
  expenses: string;
  operating_result: string;
}

export interface CategoryBreakdownItem {
  category: string;
  total: string;
  percentage: string;
  count: number;
}

export interface DashboardSummary {
  business_id: string;
  currency: string;
  total_sales: string;
  total_expenses: string;
  operating_result: string;
  operating_result_note: string;
  transaction_count: number;
  recent_transactions: Transaction[];
  daily_series: DailyCashflowPoint[];
  monthly_series: MonthlyCashflowPoint[];
  expense_breakdown: CategoryBreakdownItem[];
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

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface RegisterResult {
  id: string;
  email: string;
  full_name: string;
}
