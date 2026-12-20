CREATE TABLE transaction_history (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL,
    transaction_id UUID NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    transaction_type VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    source_wallet_id UUID NULL,
    target_wallet_id UUID NULL,
    source_user_id UUID NULL,
    target_user_id UUID NULL,
    amount NUMERIC(19, 4) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    description VARCHAR(255),
    idempotency_key VARCHAR(128),
    correlation_id VARCHAR(64),
    occurred_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_tx_history_event_id UNIQUE (event_id),
    CONSTRAINT uq_tx_history_transaction_id UNIQUE (transaction_id),
    CONSTRAINT chk_tx_history_event_type CHECK (
        event_type IN ('DEPOSIT_COMPLETED', 'WITHDRAWAL_COMPLETED', 'TRANSFER_COMPLETED')
    ),
    CONSTRAINT chk_tx_history_type CHECK (
        transaction_type IN ('DEPOSIT', 'WITHDRAWAL', 'TRANSFER')
    ),
    CONSTRAINT chk_tx_history_status CHECK (status IN ('COMPLETED')),
    CONSTRAINT chk_tx_history_amount_positive CHECK (amount > 0)
);

CREATE INDEX idx_tx_history_source_user_created
    ON transaction_history (source_user_id, created_at DESC, id DESC);

CREATE INDEX idx_tx_history_target_user_created
    ON transaction_history (target_user_id, created_at DESC, id DESC);

CREATE INDEX idx_tx_history_type_currency_created
    ON transaction_history (transaction_type, currency, created_at DESC, id DESC);

CREATE INDEX idx_tx_history_occurred_at
    ON transaction_history (occurred_at DESC);
