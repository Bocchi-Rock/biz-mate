import type {
  AiTransactionProposal,
  AccountDeletionConfirmationResult,
  AccountDeletionResult,
  AccountDeletionStatus,
  AppLanguage,
  AssistantChatResponse,
  AssistantChatTurn,
  Business,
  BusinessCreateInput,
  BusinessDeleteResult,
  BusinessUpdateInput,
  DashboardSummary,
  DocumentRecord,
  DocumentSignedUrlResponse,
  ForgotPasswordResult,
  HealthResponse,
  PasswordResetStatus,
  Profile,
  ProfileUpdateInput,
  PasswordUpdateResult,
  RegisterPayload,
  RegisterResult,
  ResendVerificationResult,
  Transaction,
  TransactionConfirmInput,
  TransactionConfirmResult,
  TransactionCreateInput,
  TransactionFilters,
  TransactionUpdateInput,
} from "./types";

export interface ApiClientConfig {
  getBaseUrl: () => string;
}

/** Create a platform-agnostic BizMate API client usable across Web, Desktop, and Mobile. */
export function createBizMateApiClient(config: ApiClientConfig) {
  async function apiFetch<T>(
    path: string,
    options: RequestInit & { token?: string } = {}
  ): Promise<T> {
    const { token, headers, ...rest } = options;
    const mergedHeaders = new Headers(headers);
    if (
      !mergedHeaders.has("Content-Type") &&
      rest.body &&
      !(rest.body instanceof FormData)
    ) {
      mergedHeaders.set("Content-Type", "application/json");
    }
    if (token) {
      mergedHeaders.set("Authorization", `Bearer ${token}`);
    }

    const baseUrl = config.getBaseUrl().replace(/\/+$/, "");
    const response = await fetch(`${baseUrl}${path}`, {
      ...rest,
      headers: mergedHeaders,
      cache: "no-store",
    });

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      try {
        const errBody = (await response.json()) as {
          detail?: string;
          errors?: Array<{ msg?: string }>;
        };
        if (errBody.detail) {
          message = errBody.detail;
          if (errBody.errors?.[0]?.msg) {
            message = `${errBody.detail} (${errBody.errors[0].msg})`;
          }
        }
      } catch {
        // Ignore non-JSON error bodies.
      }
      throw new Error(message);
    }

    return (await response.json()) as T;
  }

  return {
    checkBackendHealth: () =>
      apiFetch<HealthResponse>("/health", { method: "GET" }),

    registerAccount: (payload: RegisterPayload) =>
      apiFetch<RegisterResult>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),

    resendVerificationEmail: (email: string, redirectUrl?: string) =>
      apiFetch<ResendVerificationResult>("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify(
          redirectUrl ? { email, redirect_url: redirectUrl } : { email }
        ),
      }),

    requestPasswordReset: (email: string, redirectUrl?: string) =>
      apiFetch<ForgotPasswordResult>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(
          redirectUrl ? { email, redirect_url: redirectUrl } : { email }
        ),
      }),

    getPasswordResetStatus: () =>
      apiFetch<PasswordResetStatus>("/auth/password-reset-status", {
        method: "GET",
      }),

    updateMyProfile: (token: string, payload: ProfileUpdateInput) =>
      apiFetch<Profile>("/auth/profile", {
        method: "PATCH",
        token,
        body: JSON.stringify(payload),
      }),

    updateMyPassword: (token: string, password: string) =>
      apiFetch<PasswordUpdateResult>("/auth/password", {
        method: "PATCH",
        token,
        body: JSON.stringify({ password }),
      }),

    requestAccountDeletionConfirmation: (token: string, confirmEmail: string) =>
      apiFetch<AccountDeletionConfirmationResult>("/auth/account/delete-confirmation", {
        method: "POST",
        token,
        body: JSON.stringify({ confirm_email: confirmEmail }),
      }),

    getAccountDeletionStatus: () =>
      apiFetch<AccountDeletionStatus>("/auth/account/deletion-status", {
        method: "GET",
      }),

    confirmAccountDeletion: (token: string) =>
      apiFetch<AccountDeletionResult>("/auth/account/confirm-deletion", {
        method: "POST",
        body: JSON.stringify({ token }),
      }),

    listBusinesses: (token: string) =>
      apiFetch<Business[]>("/businesses", { method: "GET", token }),

    createBusiness: (token: string, payload: BusinessCreateInput) =>
      apiFetch<Business>("/businesses", {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      }),

    updateBusiness: (
      businessId: string,
      token: string,
      payload: BusinessUpdateInput
    ) =>
      apiFetch<Business>(`/businesses/${businessId}`, {
        method: "PATCH",
        token,
        body: JSON.stringify(payload),
      }),

    deleteBusiness: (businessId: string, token: string) =>
      apiFetch<BusinessDeleteResult>(`/businesses/${businessId}`, {
        method: "DELETE",
        token,
      }),

    listTransactions: (
      businessId: string,
      token: string,
      filters: TransactionFilters = {}
    ) => {
      const query = new URLSearchParams();
      if (filters.transaction_type) {
        query.set("transaction_type", filters.transaction_type);
      }
      if (filters.category) {
        query.set("category", filters.category);
      }
      if (filters.start_date) {
        query.set("start_date", filters.start_date);
      }
      if (filters.end_date) {
        query.set("end_date", filters.end_date);
      }
      const qs = query.toString();
      return apiFetch<Transaction[]>(
        `/businesses/${businessId}/transactions${qs ? `?${qs}` : ""}`,
        { method: "GET", token }
      );
    },

    createTransaction: (
      businessId: string,
      token: string,
      payload: TransactionCreateInput
    ) =>
      apiFetch<Transaction>(`/businesses/${businessId}/transactions`, {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      }),

    updateTransaction: (
      transactionId: string,
      token: string,
      payload: TransactionUpdateInput
    ) =>
      apiFetch<Transaction>(`/transactions/${transactionId}`, {
        method: "PATCH",
        token,
        body: JSON.stringify(payload),
      }),

    deleteTransaction: (transactionId: string, token: string) =>
      apiFetch<{ deleted: boolean; id: string }>(
        `/transactions/${transactionId}`,
        { method: "DELETE", token }
      ),

    getDashboardSummary: (businessId: string, token: string) =>
      apiFetch<DashboardSummary>(`/businesses/${businessId}/dashboard/summary`, {
        method: "GET",
        token,
      }),

    captureReceiptWithAi: (
      businessId: string,
      token: string,
      file: Blob | File,
      filename?: string
    ) => {
      const formData = new FormData();
      if (filename) {
        formData.append("file", file, filename);
      } else {
        formData.append("file", file);
      }
      return apiFetch<AiTransactionProposal>(
        `/businesses/${businessId}/ai/capture/receipt`,
        { method: "POST", token, body: formData }
      );
    },

    captureTextWithAi: (
      businessId: string,
      token: string,
      text: string,
      language: AppLanguage = "en"
    ) =>
      apiFetch<AiTransactionProposal>(
        `/businesses/${businessId}/ai/capture/text`,
        {
          method: "POST",
          token,
          body: JSON.stringify({ text, language }),
        }
      ),

    confirmAiProposal: (
      businessId: string,
      token: string,
      payload: TransactionConfirmInput
    ) =>
      apiFetch<TransactionConfirmResult>(
        `/businesses/${businessId}/ai/confirm`,
        {
          method: "POST",
          token,
          body: JSON.stringify(payload),
        }
      ),

    listDocuments: (businessId: string, token: string) =>
      apiFetch<DocumentRecord[]>(`/businesses/${businessId}/documents`, {
        method: "GET",
        token,
      }),

    getDocumentSignedUrl: (
      businessId: string,
      token: string,
      documentId: string
    ) =>
      apiFetch<DocumentSignedUrlResponse>(
        `/businesses/${businessId}/documents/${documentId}/url`,
        { method: "GET", token }
      ),

    discardUnconfirmedDocument: (
      businessId: string,
      token: string,
      documentId: string
    ) =>
      apiFetch<{ deleted: boolean; id: string }>(
        `/businesses/${businessId}/documents/${documentId}`,
        { method: "DELETE", token }
      ),

    askAssistant: (
      businessId: string,
      token: string,
      question: string,
      history: AssistantChatTurn[],
      language: AppLanguage = "en"
    ) =>
      apiFetch<AssistantChatResponse>(
        `/businesses/${businessId}/assistant/chat`,
        {
          method: "POST",
          token,
          body: JSON.stringify({ question, history, language }),
        }
      ),
  };
}
