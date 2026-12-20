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

export type ScheduledTransferStatus =
  | "SCHEDULED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type RecurringFrequency = "DAILY" | "WEEKLY" | "MONTHLY";

export type RecurringScheduleStatus = "ACTIVE" | "CANCELLED" | "COMPLETED";

export type PaymentKind = "SCHEDULED_TRANSFER" | "RECURRING_PAYMENT";

export type ExecutionAttemptStatus =
  | "SCHEDULED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface CreateScheduledTransferRequest {
  sourceWalletId: string;
  targetWalletId: string;
  amount: string;
  scheduledAt: string;
  description?: string;
}

export interface ScheduledTransferResponse {
  id: string;
  userId: string;
  sourceWalletId: string;
  targetWalletId: string;
  amount: string | number;
  currency: string;
  description: string | null;
  scheduledAt: string;
  status: ScheduledTransferStatus;
  ledgerTransactionId: string | null;
  failureCode: string | null;
  failureReason: string | null;
  executedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRecurringScheduleRequest {
  sourceWalletId: string;
  targetWalletId: string;
  amount: string;
  currency: string;
  frequency: RecurringFrequency;
  startAt: string;
  endAt?: string;
  description?: string;
}

export interface RecurringScheduleResponse {
  id: string;
  userId: string;
  sourceWalletId: string;
  targetWalletId: string;
  amount: string | number;
  currency: string;
  frequency: RecurringFrequency;
  description: string | null;
  startAt: string;
  endAt: string | null;
  nextExecutionAt: string | null;
  lastExecutionAt: string | null;
  occurrenceCount: number;
  status: RecurringScheduleStatus;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentExecutionResponse {
  id: string;
  paymentKind: PaymentKind;
  scheduledTransferId: string | null;
  recurringScheduleId: string | null;
  occurrenceNumber: number;
  sourceWalletId: string;
  targetWalletId: string;
  amount: string | number;
  currency: string;
  description: string | null;
  scheduledFor: string;
  status: ExecutionAttemptStatus;
  ledgerTransactionId: string | null;
  attemptCount: number;
  failureCode: string | null;
  failureReason: string | null;
  executedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
