import { createBizMateApiClient, formatMoney } from "@bizmate/shared";

/** Return the configured FastAPI backend base URL without trailing slash. */
export function getApiBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ?? "http://localhost:8000";
  return raw.replace(/\/+$/, "");
}

export { formatMoney };

const client = createBizMateApiClient({ getBaseUrl: getApiBaseUrl });

export const checkBackendHealth = client.checkBackendHealth;
export const registerAccount = client.registerAccount;
export const resendVerificationEmail = client.resendVerificationEmail;
export const requestPasswordReset = client.requestPasswordReset;
export const getPasswordResetStatus = client.getPasswordResetStatus;
export const updateMyProfile = client.updateMyProfile;
export const updateMyPassword = client.updateMyPassword;
export const requestAccountDeletionConfirmation =
  client.requestAccountDeletionConfirmation;
export const getAccountDeletionStatus = client.getAccountDeletionStatus;
export const confirmAccountDeletion = client.confirmAccountDeletion;
export const listBusinesses = client.listBusinesses;
export const createBusiness = client.createBusiness;
export const updateBusiness = client.updateBusiness;
export const deleteBusiness = client.deleteBusiness;
export const listTransactions = client.listTransactions;
export const createTransaction = client.createTransaction;
export const updateTransaction = client.updateTransaction;
export const deleteTransaction = client.deleteTransaction;
export const getDashboardSummary = client.getDashboardSummary;
export const captureReceiptWithAi = client.captureReceiptWithAi;
export const captureTextWithAi = client.captureTextWithAi;
export const confirmAiProposal = client.confirmAiProposal;
export const listDocuments = client.listDocuments;
export const getDocumentSignedUrl = client.getDocumentSignedUrl;
export const discardUnconfirmedDocument = client.discardUnconfirmedDocument;
export const askAssistant = client.askAssistant;

export type { TransactionFilters } from "@bizmate/shared";
