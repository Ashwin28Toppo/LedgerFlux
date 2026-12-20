-- Phase 2: Scheduled Transfers, Recurring Payment Schedules, and Payment Execution Attempts

CREATE TABLE scheduled_transfers (
    id                      UUID PRIMARY KEY,
    user_id                 UUID NOT NULL,
    source_wallet_id        UUID NOT NULL REFERENCES wallets(id),
    target_wallet_id        UUID NOT NULL REFERENCES wallets(id),
    amount                  NUMERIC(19, 4) NOT NULL,
    currency                VARCHAR(3) NOT NULL,
    description             VARCHAR(255),
    scheduled_at            TIMESTAMPTZ NOT NULL,
    status                  VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED',
    idempotency_key         VARCHAR(128) NOT NULL,
    request_hash            VARCHAR(64) NOT NULL,
    ledger_transaction_id   UUID NULL REFERENCES ledger_transactions(id),
    failure_code            VARCHAR(64),
    failure_reason          VARCHAR(500),
    executed_at             TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    version                 BIGINT NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ NOT NULL,
    updated_at              TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_sched_tx_user_idempotency UNIQUE (user_id, idempotency_key),
    CONSTRAINT chk_sched_tx_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_sched_tx_distinct_wallets CHECK (source_wallet_id <> target_wallet_id),
    CONSTRAINT chk_sched_tx_status CHECK (status IN ('SCHEDULED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'))
);

CREATE INDEX idx_sched_tx_user_created
    ON scheduled_transfers (user_id, created_at DESC);

CREATE INDEX idx_sched_tx_due
    ON scheduled_transfers (scheduled_at)
    WHERE status = 'SCHEDULED';


CREATE TABLE recurring_payment_schedules (
    id                      UUID PRIMARY KEY,
    user_id                 UUID NOT NULL,
    source_wallet_id        UUID NOT NULL REFERENCES wallets(id),
    target_wallet_id        UUID NOT NULL REFERENCES wallets(id),
    amount                  NUMERIC(19, 4) NOT NULL,
    currency                VARCHAR(3) NOT NULL,
    frequency               VARCHAR(16) NOT NULL,
    description             VARCHAR(255),
    start_at                TIMESTAMPTZ NOT NULL,
    end_at                  TIMESTAMPTZ NULL,
    next_execution_at       TIMESTAMPTZ NULL,
    last_execution_at       TIMESTAMPTZ NULL,
    occurrence_count        INT NOT NULL DEFAULT 0,
    status                  VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    idempotency_key         VARCHAR(128) NOT NULL,
    request_hash            VARCHAR(64) NOT NULL,
    cancelled_at            TIMESTAMPTZ,
    version                 BIGINT NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ NOT NULL,
    updated_at              TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_recur_user_idempotency UNIQUE (user_id, idempotency_key),
    CONSTRAINT chk_recur_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_recur_distinct_wallets CHECK (source_wallet_id <> target_wallet_id),
    CONSTRAINT chk_recur_frequency CHECK (frequency IN ('DAILY', 'WEEKLY', 'MONTHLY')),
    CONSTRAINT chk_recur_occurrence_count CHECK (occurrence_count >= 0),
    CONSTRAINT chk_recur_end_after_start CHECK (end_at IS NULL OR end_at >= start_at),
    CONSTRAINT chk_recur_status CHECK (status IN ('ACTIVE', 'CANCELLED', 'COMPLETED'))
);

CREATE INDEX idx_recur_user_created
    ON recurring_payment_schedules (user_id, created_at DESC);

CREATE INDEX idx_recur_due
    ON recurring_payment_schedules (next_execution_at)
    WHERE status = 'ACTIVE' AND next_execution_at IS NOT NULL;


CREATE TABLE payment_execution_attempts (
    id                          UUID PRIMARY KEY,
    payment_kind                VARCHAR(32) NOT NULL,
    scheduled_transfer_id       UUID NULL REFERENCES scheduled_transfers(id),
    recurring_schedule_id       UUID NULL REFERENCES recurring_payment_schedules(id),
    occurrence_number           INT NOT NULL,
    user_id                     UUID NOT NULL,
    source_wallet_id            UUID NOT NULL REFERENCES wallets(id),
    target_wallet_id            UUID NOT NULL REFERENCES wallets(id),
    amount                      NUMERIC(19, 4) NOT NULL,
    currency                    VARCHAR(3) NOT NULL,
    description                 VARCHAR(255),
    scheduled_for               TIMESTAMPTZ NOT NULL,
    status                      VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED',
    execution_idempotency_key   VARCHAR(128) NOT NULL,
    ledger_transaction_id       UUID NULL REFERENCES ledger_transactions(id),
    attempt_count               INT NOT NULL DEFAULT 0,
    failure_code                VARCHAR(64),
    failure_reason              VARCHAR(500),
    correlation_id              VARCHAR(64),
    processing_started_at       TIMESTAMPTZ,
    executed_at                 TIMESTAMPTZ,
    version                     BIGINT NOT NULL DEFAULT 0,
    created_at                  TIMESTAMPTZ NOT NULL,
    updated_at                  TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_exec_idempotency_key UNIQUE (execution_idempotency_key),
    CONSTRAINT chk_exec_kind CHECK (payment_kind IN ('SCHEDULED_TRANSFER', 'RECURRING_PAYMENT')),
    CONSTRAINT chk_exec_occurrence_positive CHECK (occurrence_number >= 1),
    CONSTRAINT chk_exec_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_exec_attempt_count CHECK (attempt_count >= 0),
    CONSTRAINT chk_exec_status CHECK (status IN ('SCHEDULED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED')),
    CONSTRAINT chk_exec_parent_ref CHECK (
        (payment_kind = 'SCHEDULED_TRANSFER' AND scheduled_transfer_id IS NOT NULL AND recurring_schedule_id IS NULL)
        OR
        (payment_kind = 'RECURRING_PAYMENT' AND recurring_schedule_id IS NOT NULL AND scheduled_transfer_id IS NULL)
    )
);

CREATE UNIQUE INDEX uq_exec_scheduled_transfer
    ON payment_execution_attempts (scheduled_transfer_id)
    WHERE scheduled_transfer_id IS NOT NULL;

CREATE UNIQUE INDEX uq_exec_recurring_occurrence
    ON payment_execution_attempts (recurring_schedule_id, occurrence_number)
    WHERE recurring_schedule_id IS NOT NULL;

CREATE INDEX idx_exec_due
    ON payment_execution_attempts (scheduled_for, created_at)
    WHERE status = 'SCHEDULED';

CREATE INDEX idx_exec_stale_processing
    ON payment_execution_attempts (processing_started_at)
    WHERE status = 'PROCESSING';

CREATE INDEX idx_exec_user_created
    ON payment_execution_attempts (user_id, created_at DESC);

CREATE INDEX idx_exec_recurring_created
    ON payment_execution_attempts (recurring_schedule_id, occurrence_number DESC)
    WHERE recurring_schedule_id IS NOT NULL;
