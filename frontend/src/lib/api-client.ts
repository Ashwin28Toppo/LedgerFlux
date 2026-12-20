import axios, { AxiosError } from "axios";
import type {
  ApiErrorResponse,
  AuthUser,
  CreateRecurringScheduleRequest,
  CreateScheduledTransferRequest,
  CreateWalletRequest,
  DepositRequest,
  ExecutionAttemptStatus,
  PagedResponse,
  PagedTransactionResponse,
  PaymentExecutionResponse,
  RecurringScheduleResponse,
  ScheduledTransferResponse,
  TransactionFilterParams,
  TransactionHistoryResponse,
  TransactionResponse,
  TransferRequest,
  UpdateProfileRequest,
  UserProfileResponse,
  WalletResponse,
  WithdrawRequest,
} from "@/lib/types/api";
import { generateUuid } from "@/lib/utils";

export class LedgerFluxApiError extends Error {
  readonly status: number;
  readonly error: string;
  readonly correlationId?: string;
  readonly path?: string;

  constructor(payload: Partial<ApiErrorResponse> & { status: number; message: string }) {
    super(payload.message);
    this.name = "LedgerFluxApiError";
    this.status = payload.status;
    this.error = payload.error ?? "API_ERROR";
    this.correlationId = payload.correlationId;
    this.path = payload.path;
  }
}

const http = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

http.interceptors.request.use((config) => {
  if (!config.headers["X-Correlation-Id"]) {
    config.headers["X-Correlation-Id"] = generateUuid();
  }
  return config;
});

export function toApiError(err: unknown): LedgerFluxApiError {
  if (err instanceof LedgerFluxApiError) {
    return err;
  }
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<Partial<ApiErrorResponse>>;
    const status = axiosErr.response?.status ?? 500;
    const data = axiosErr.response?.data;

    if (
      status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login") &&
      !window.location.pathname.startsWith("/register")
    ) {
      window.location.replace("/login?reason=session_expired");
    }

    return new LedgerFluxApiError({
      status,
      error: data?.error ?? (status === 401 ? "UNAUTHORIZED" : "REQUEST_FAILED"),
      message:
        data?.message ??
        (status === 0 || !axiosErr.response
          ? "Unable to reach the LedgerFlux server. Please check your connection."
          : axiosErr.message || "An unexpected error occurred"),
      correlationId: data?.correlationId,
      path: data?.path,
    });
  }
  return new LedgerFluxApiError({
    status: 500,
    error: "UNKNOWN_ERROR",
    message: err instanceof Error ? err.message : "An unexpected error occurred",
  });
}

async function request<T>(fn: () => Promise<{ data: T }>): Promise<T> {
  try {
    const res = await fn();
    return res.data;
  } catch (err) {
    throw toApiError(err);
  }
}

export const authApi = {
  login: (payload: { email: string; password: string }) =>
    request<AuthUser>(() => http.post<AuthUser>("/auth/login", payload)),

  register: (payload: { email: string; password: string; fullName: string }) =>
    request<AuthUser>(() => http.post<AuthUser>("/auth/register", payload)),

  logout: () => request<{ success: boolean }>(() => http.post("/auth/logout")),
};

export const userApi = {
  getProfile: () => request<UserProfileResponse>(() => http.get("/v1/users/me")),

  updateProfile: (payload: UpdateProfileRequest) =>
    request<UserProfileResponse>(() => http.patch("/v1/users/me", payload)),
};

export const walletApi = {
  listWallets: () => request<WalletResponse[]>(() => http.get("/v1/wallets")),

  getWallet: (walletId: string) =>
    request<WalletResponse>(() => http.get(`/v1/wallets/${walletId}`)),

  createWallet: (payload: CreateWalletRequest) =>
    request<WalletResponse>(() => http.post("/v1/wallets", payload)),

  deposit: async (
    walletId: string,
    payload: DepositRequest,
    idempotencyKey: string
  ): Promise<TransactionResponse> => {
    try {
      const res = await http.post<TransactionResponse>(
        `/v1/wallets/${walletId}/deposit`,
        payload,
        {
          headers: {
            "Idempotency-Key": idempotencyKey,
          },
        }
      );
      return {
        ...res.data,
        replayed: res.headers["x-idempotent-replayed"] === "true",
      };
    } catch (err) {
      throw toApiError(err);
    }
  },

  withdraw: async (
    walletId: string,
    payload: WithdrawRequest,
    idempotencyKey: string
  ): Promise<TransactionResponse> => {
    try {
      const res = await http.post<TransactionResponse>(
        `/v1/wallets/${walletId}/withdraw`,
        payload,
        {
          headers: {
            "Idempotency-Key": idempotencyKey,
          },
        }
      );
      return {
        ...res.data,
        replayed: res.headers["x-idempotent-replayed"] === "true",
      };
    } catch (err) {
      throw toApiError(err);
    }
  },

  transfer: async (
    payload: TransferRequest,
    idempotencyKey: string
  ): Promise<TransactionResponse> => {
    try {
      const res = await http.post<TransactionResponse>("/v1/transfers", payload, {
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
      });
      return {
        ...res.data,
        replayed: res.headers["x-idempotent-replayed"] === "true",
      };
    } catch (err) {
      throw toApiError(err);
    }
  },
};

export const transactionApi = {
  listTransactions: (params: TransactionFilterParams = {}) => {
    const query = new URLSearchParams();
    if (params.type) query.set("type", params.type);
    if (params.currency) query.set("currency", params.currency);
    if (params.walletId) query.set("walletId", params.walletId);
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    if (params.page !== undefined) query.set("page", String(params.page));
    if (params.size !== undefined) query.set("size", String(params.size));
    const qs = query.toString();
    return request<PagedTransactionResponse>(() =>
      http.get(`/v1/transactions${qs ? `?${qs}` : ""}`)
    );
  },

  getTransaction: (id: string) =>
    request<TransactionHistoryResponse>(() => http.get(`/v1/transactions/${id}`)),
};

export const scheduledPaymentApi = {
  create: (payload: CreateScheduledTransferRequest, idempotencyKey: string) =>
    request<ScheduledTransferResponse>(() =>
      http.post("/v1/scheduled-transfers", payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      })
    ),

  list: (page = 0, size = 20) =>
    request<PagedResponse<ScheduledTransferResponse>>(() =>
      http.get(`/v1/scheduled-transfers?page=${page}&size=${size}`)
    ),

  get: (id: string) =>
    request<ScheduledTransferResponse>(() =>
      http.get(`/v1/scheduled-transfers/${id}`)
    ),

  cancel: (id: string) =>
    request<ScheduledTransferResponse>(() =>
      http.post(`/v1/scheduled-transfers/${id}/cancel`)
    ),
};

export const recurringPaymentApi = {
  create: (payload: CreateRecurringScheduleRequest, idempotencyKey: string) =>
    request<RecurringScheduleResponse>(() =>
      http.post("/v1/recurring-payments", payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      })
    ),

  list: (page = 0, size = 20) =>
    request<PagedResponse<RecurringScheduleResponse>>(() =>
      http.get(`/v1/recurring-payments?page=${page}&size=${size}`)
    ),

  get: (id: string) =>
    request<RecurringScheduleResponse>(() =>
      http.get(`/v1/recurring-payments/${id}`)
    ),

  cancel: (id: string) =>
    request<RecurringScheduleResponse>(() =>
      http.post(`/v1/recurring-payments/${id}/cancel`)
    ),
};

export const paymentExecutionApi = {
  list: (
    params: {
      scheduledTransferId?: string;
      recurringScheduleId?: string;
      status?: ExecutionAttemptStatus;
      page?: number;
      size?: number;
    } = {}
  ) => {
    const query = new URLSearchParams();
    if (params.scheduledTransferId)
      query.set("scheduledTransferId", params.scheduledTransferId);
    if (params.recurringScheduleId)
      query.set("recurringScheduleId", params.recurringScheduleId);
    if (params.status) query.set("status", params.status);
    if (params.page !== undefined) query.set("page", String(params.page));
    if (params.size !== undefined) query.set("size", String(params.size));
    const qs = query.toString();
    return request<PagedResponse<PaymentExecutionResponse>>(() =>
      http.get(`/v1/payment-executions${qs ? `?${qs}` : ""}`)
    );
  },
};
