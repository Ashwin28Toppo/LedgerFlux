export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  correlationId?: string;
}

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
}

export interface AuthResponse extends AuthUser {
  accessToken: string;
  expiresInSeconds: number;
}

export type UserStatus = "ACTIVE" | "DISABLED";

export interface UserProfileResponse {
  userId: string;
  email: string;
  fullName: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileRequest {
  fullName: string;
}

export type WalletStatus = "ACTIVE" | "FROZEN" | "CLOSED";

export interface WalletResponse {
  id: string;
  userId: string;
  currency: string;
  balance: string | number;
  status: WalletStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWalletRequest {
  currency: string;
}

export type TransactionType = "DEPOSIT" | "WITHDRAWAL" | "TRANSFER";
export type TransactionStatus = "COMPLETED";
export type TransactionEventType =
  | "DEPOSIT_COMPLETED"
  | "WITHDRAWAL_COMPLETED"
  | "TRANSFER_COMPLETED";

export interface DepositRequest {
  amount: string;
  description?: string;
}

export interface WithdrawRequest {
  amount: string;
  description?: string;
}

export interface TransferRequest {
  sourceWalletId: string;
  targetWalletId: string;
  amount: string;
  description?: string;
}

export interface TransactionResponse {
  transactionId: string;
  transactionType: TransactionType;
  status: TransactionStatus;
  sourceWalletId: string | null;
  targetWalletId: string | null;
  amount: string | number;
  currency: string;
  description: string | null;
  idempotencyKey: string;
  createdAt: string;
  replayed?: boolean;
}

export interface TransactionHistoryResponse {
  transactionId: string;
  eventId: string;
  eventType: TransactionEventType;
  transactionType: TransactionType;
  status: string;
  sourceWalletId: string | null;
  targetWalletId: string | null;
  sourceUserId: string | null;
  targetUserId: string | null;
  amount: string | number;
  currency: string;
  description: string | null;
  correlationId: string | null;
  occurredAt: string;
  createdAt: string;
}

export interface PagedTransactionResponse {
  content: TransactionHistoryResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface TransactionFilterParams {
  type?: TransactionType;
  currency?: string;
  walletId?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}
