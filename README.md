# LedgerFlux

**Event-Driven Digital Wallet & Financial Transaction Management Platform**

LedgerFlux is a multi-currency digital wallet and ledger platform built with a **Spring Boot 4.1 / Java 21** microservices backend and a **Next.js (App Router) / TypeScript** frontend. It implements an immutable double-entry ledger, transactional outbox event publishing over **Apache Kafka**, pessimistic row-level locking for concurrent balance updates, idempotent financial mutations, and JWT authentication behind **Spring Cloud Gateway**.

> **Important Notice on Simulated Funds**  
> Deposits and withdrawals in LedgerFlux are **simulated** for ledger demonstration and testing purposes. They do not connect to real bank accounts, payment processors, or card networks.

---

## Table of Contents

1. [Project Overview and Purpose](#1-project-overview-and-purpose)
2. [Key Features](#2-key-features)
3. [Complete Technology Stack](#3-complete-technology-stack)
4. [System Architecture](#4-system-architecture)
5. [Microservices and Responsibilities](#5-microservices-and-responsibilities)
6. [Database Architecture](#6-database-architecture)
7. [Kafka Event-Driven Architecture & Transaction Flow](#7-kafka-event-driven-architecture--transaction-flow)
8. [Repository Structure](#8-repository-structure)
9. [Prerequisites & Installation Requirements](#9-prerequisites--installation-requirements)
10. [Environment Variable Configuration](#10-environment-variable-configuration)
11. [Starting the Backend with Docker Compose](#11-starting-the-backend-with-docker-compose)
12. [Running the Next.js Frontend Locally](#12-running-the-nextjs-frontend-locally)
13. [Running the Complete Application (End-to-End Order)](#13-running-the-complete-application-end-to-end-order)
14. [API Endpoint Documentation](#14-api-endpoint-documentation)
15. [Swagger / OpenAPI Access](#15-swagger--openapi-access)
16. [Authentication and JWT Security Flow](#16-authentication-and-jwt-security-flow)
17. [Double-Entry Ledger, Idempotency, Concurrency & Financial Accuracy](#17-double-entry-ledger-idempotency-concurrency--financial-accuracy)
18. [Running Backend and Frontend Tests](#18-running-backend-and-frontend-tests)
19. [Production Build Instructions](#19-production-build-instructions)
20. [Current Limitations and Future Improvements](#20-current-limitations-and-future-improvements)
21. [Troubleshooting](#21-troubleshooting)

---

## 1. Project Overview and Purpose

LedgerFlux models the core architecture of a modern digital banking / wallet system:
- **Strict service boundaries**: User identity, authoritative wallet balances & double-entry ledger, read-optimized transaction history, and asynchronous notifications are separated into independent microservices with isolated PostgreSQL databases.
- **Financial correctness**: Balances use `NUMERIC(19, 4)` (`BigDecimal` at scale 4 in Java, `BigInt` scaled to `10^4` in TypeScript—never IEEE-754 floating-point arithmetic).
- **Reliable event propagation**: `wallet-service` writes financial mutations and outbox events in the same ACID database transaction, publishing to Kafka asynchronously with retry and dead-letter topic (DLT) handling on consumers.
- **Unified entry point**: `api-gateway` routes all `/api/v1/**` traffic and validates HS256 JWTs at the edge, while the Next.js frontend uses a same-origin Backend-for-Frontend (BFF) proxy storing JWTs in `HttpOnly` cookies.

---

## 2. Key Features

### Implemented Backend Features
- User registration, login, and profile retrieval/update (`fullName`) with BCrypt password hashing and HS256 JWT issuance.
- Multi-currency wallet creation (one wallet per user per ISO-4217 currency) with `ACTIVE`, `FROZEN`, and `CLOSED` statuses.
- Simulated deposits, withdrawals, and atomic same-currency wallet-to-wallet transfers.
- Immutable `ledger_transactions` and `ledger_entries` enforced by PostgreSQL `BEFORE UPDATE OR DELETE` triggers.
- Required `Idempotency-Key` header on deposits, withdrawals, and transfers with SHA-256 request-hash conflict detection (`409 IDEMPOTENCY_KEY_CONFLICT`) and replay indicator (`X-Idempotent-Replayed: true`).
- Transactional Outbox (`outbox_events`) publishing to Kafka topic `wallet.transactions` with exponential backoff retries.
- Eventual-consistency CQRS read projection in `transaction-service` with filtering (`type`, `currency`, `walletId`, `from`, `to`) and Spring Data pagination.
- Idempotent notification consumer (`notification-service`) with `processed_events` deduplication and `wallet.transactions.dlt` dead-letter routing.

### Implemented Frontend Features
- Same-origin Next.js Route Handler BFF proxy (`/api/auth/*`, `/api/v1/[...path]`) with `HttpOnly`, `SameSite=Lax` JWT cookies and Next.js middleware route protection.
- Authentication pages (`/login`, `/register`) with Zod validation and password visibility toggle.
- Overview dashboard (`/dashboard`) showing same-currency balance totals (never summing across different currencies), wallet cards, quick actions, Recharts activity chart, and recent transactions.
- Wallet management (`/wallets`) with ISO-4217 currency selector, duplicate-currency prevention, and one-click Wallet UUID copy.
- Simulated deposit (`/deposit`), withdrawal (`/withdraw`), and peer-to-peer transfer (`/transfer`) flows with currency-precision validation, confirmation modals, stable `Idempotency-Key` per submission, and receipt cards.
- Paginated transaction history (`/transactions`) with backend filters, client-side quick filter for the current page, and a transaction detail dialog.
- Profile & session management (`/profile`) and light/dark theme toggle.

---

## 3. Complete Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend Runtime & Framework** | Java 21, Spring Boot `4.1.4`, Spring Cloud `2025.1.5` (WebFlux Gateway), Spring Security (OAuth2 Resource Server JWT), Spring Data JPA |
| **Database & Migrations** | PostgreSQL 16 (`postgres:16-alpine`), Flyway |
| **Messaging** | Apache Kafka `3.8.1` (KRaft mode, no ZooKeeper), Spring Kafka |
| **API Docs** | Springdoc OpenAPI `3.2.0` (Swagger UI aggregated on API Gateway) |
| **Frontend Framework** | Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.x` |
| **Styling & UI** | Tailwind CSS `4.3.3`, Radix UI primitives, Lucide React, Sonner toasts |
| **Forms, Validation & Charts** | React Hook Form, Zod, Axios, Recharts |
| **Containerization & CI** | Docker, Docker Compose, GitHub Actions (`mvn ... clean verify` with Testcontainers) |

---

## 4. System Architecture

```mermaid
flowchart LR
    Browser["Browser (Next.js UI :3000)"] -->|Same-origin + HttpOnly Cookie| BFF["Next.js BFF Route Handlers (/api/auth/*, /api/v1/*)"]
    BFF -->|Authorization: Bearer JWT| GW["api-gateway (:8080)"]

    GW -->|/api/v1/auth/**, /api/v1/users/**| US["user-service (:8081)"]
    GW -->|/api/v1/wallets/**, /api/v1/transfers/**| WS["wallet-service (:8082)"]
    GW -->|/api/v1/transactions/**| TS["transaction-service (:8083)"]

    US --> DB1[("PostgreSQL: user_db")]
    WS --> DB2[("PostgreSQL: wallet_db")]
    TS --> DB3[("PostgreSQL: transaction_db")]
    NS["notification-service (:8084)"] --> DB4[("PostgreSQL: notification_db")]

    WS -->|OutboxPublisher| K["Apache Kafka (:9092 / :29092)<br/>Topic: wallet.transactions"]
    K --> TS
    K --> NS
    TS -->|On exhausted retries| DLT["Topic: wallet.transactions.dlt"]
    NS -->|On exhausted retries| DLT
```

---

## 5. Microservices and Responsibilities

| Module | Default Port | Responsibility |
| --- | --- | --- |
| **`ledgerflux-common`** | Library | Shared DTOs (`ApiErrorResponse`), Kafka event contracts (`TransactionEvent`, `TransactionEventType`), `JwtSecuritySupport` (HS256 key & claim helpers), and `CorrelationHeaders`. |
| **`api-gateway`** | `8080` | Spring Cloud WebFlux Gateway. Validates HS256 JWTs (`exp`, `sub` UUID, `email`, `iss`), injects/forwards `X-Correlation-Id`, routes `/api/v1/**`, and aggregates Swagger UI. |
| **`user-service`** | `8081` | User registration, BCrypt login, HS256 JWT minting (`JwtTokenService`), and `/api/v1/users/me` profile retrieval/updates. |
| **`wallet-service`** | `8082` | Authoritative wallet balances, ISO-4217 validation (`MoneyValidator`), double-entry ledger (`DoubleEntryFactory`), idempotency enforcement, pessimistic locking, and `OutboxPublisher`. |
| **`transaction-service`** | `8083` | Consumes `wallet.transactions` from Kafka into `transaction_history` and serves paginated, filtered read queries (`/api/v1/transactions`). |
| **`notification-service`** | `8084` | Consumes `wallet.transactions` from Kafka, deduplicates via `processed_events`, and dispatches notifications via `LoggingNotificationDispatcher`. |

---

## 6. Database Architecture

A single PostgreSQL 16 container (`ledgerflux-postgres`, port `5432`) hosts **four logically isolated databases** created at startup by [`docker/postgres/init-databases.sql`](docker/postgres/init-databases.sql). Each service validates its schema with `spring.jpa.hibernate.ddl-auto=validate` and applies migrations via Flyway:

| Database | Service | Flyway Migration | Tables |
| --- | --- | --- | --- |
| **`user_db`** | `user-service` | `V1__init_users.sql` | `users` (unique `email`, `ACTIVE`/`DISABLED` status) |
| **`wallet_db`** | `wallet-service` | `V1__init_wallet_schema.sql` | `wallets` (unique `(user_id, currency)`, `balance >= 0`, optimistic `version`), `ledger_transactions` (immutable), `ledger_entries` (immutable double-entry), `outbox_events` |
| **`transaction_db`** | `transaction-service` | `V1__init_transaction_history.sql` | `transaction_history` (unique `event_id` and `transaction_id`, indexed by user, type, currency, and `occurred_at`) |
| **`notification_db`** | `notification-service` | `V1__init_notification_events.sql` | `processed_events` (`event_id` primary key for consumer idempotency) |

---

## 7. Kafka Event-Driven Architecture & Transaction Flow

1. **Atomic Commit + Outbox**: When a deposit, withdrawal, or transfer executes in `wallet-service`, `FinancialTransactionService` locks the wallet(s), updates balances, inserts `ledger_transactions` + `ledger_entries`, and writes a `PENDING` row to `outbox_events` in the **same PostgreSQL transaction**.
2. **Scheduled Outbox Publishing**: `OutboxPublisher` polls `outbox_events` every `2000ms` (configurable via `ledgerflux.outbox.poll-interval-ms`), sends `TransactionEvent` JSON to Kafka topic **`wallet.transactions`** (3 partitions, partitioned by wallet ID), and marks events `PUBLISHED` (or schedules exponential backoff retries on failure).
3. **Consumer Groups & Deduplication**:
   - `transaction-service` (group `transaction-service`) inserts into `transaction_history`, ignoring duplicate `event_id` values.
   - `notification-service` (group `notification-service`) records `event_id` in `processed_events` and logs the notification dispatch.
4. **Retries & Dead-Letter Topic (DLT)**: Both consumers configure `DefaultErrorHandler` with `FixedBackOff` (`500ms` interval, `3` max attempts) and `DeadLetterPublishingRecoverer` routing exhausted or non-retryable (`JacksonException`, `IllegalArgumentException`) messages to **`wallet.transactions.dlt`**.

---

## 8. Repository Structure

```text
LedgerFlux/
├── .env.example                    # Environment variable template for Docker Compose
├── .github/workflows/ci.yml        # GitHub Actions Maven build & Testcontainers CI
├── docker-compose.yml              # Postgres, Kafka (KRaft), kafka-init, and 5 microservices
├── Dockerfile                      # Multi-stage parameterized build for any Maven service
├── pom.xml                         # Root Maven parent POM (Java 21, Spring Boot 4.1.4)
├── docker/
│   └── postgres/
│       └── init-databases.sql      # Creates user_db, wallet_db, transaction_db, notification_db
├── ledgerflux-common/              # Shared DTOs, Kafka events, JWT & correlation helpers
├── api-gateway/                    # Spring Cloud Gateway (:8080)
├── user-service/                   # Auth & user profiles (:8081)
├── wallet-service/                 # Wallets, double-entry ledger, outbox (:8082)
├── transaction-service/            # Transaction history read model (:8083)
├── notification-service/           # Kafka notification consumer (:8084)
└── frontend/                       # Next.js 16 App Router application (:3000)
    ├── .env.example                # LEDGERFLUX_API_GATEWAY_URL template
    ├── next.config.mjs             # Next.js & Tailwind/Turbopack config
    ├── package.json                # Frontend scripts and dependencies
    └── src/
        ├── middleware.ts           # Route protection using HttpOnly auth cookie
        ├── app/
        │   ├── api/auth/           # BFF login, register, logout handlers
        │   ├── api/v1/[...path]/   # BFF proxy attaching Bearer JWT from cookie
        │   ├── (auth)/             # /login, /register
        │   └── (app)/              # /dashboard, /wallets, /deposit, /withdraw, /transfer, /transactions, /profile
        ├── components/             # Layout shell, UI primitives, and financial components
        └── lib/                    # API client, BigInt money utilities, types, server gateway helper
```

---

## 9. Prerequisites & Installation Requirements

- **Docker Desktop** (or Docker Engine + Docker Compose v2) — required to run PostgreSQL, Kafka, and containerized microservices (and Testcontainers for backend integration tests).
- **Java 21 (JDK 21)** and **Maven 3.9+** — required only if running backend builds or tests locally outside Docker.
- **Node.js 20+** (verified with `v24.20.0`) and **npm** (verified with `11.19.0`) — required to run the Next.js frontend.

---

## 10. Environment Variable Configuration

### Root Backend Environment (`.env` in `D:\Projects\LedgerFlux`)
Copy `.env.example` to `.env` before running Docker Compose. Replace placeholder values for any non-local environment.

| Variable | Description | Default / Example |
| --- | --- | --- |
| `POSTGRES_USER` | PostgreSQL username | `ledgerflux` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `change-me-in-local-env` |
| `JWT_SECRET` | HS256 signing secret (>= 32 ASCII bytes or Base64) | `change-me-minimum-32-bytes-local-dev-secret` |
| `JWT_EXPIRATION_SECONDS` | Access token TTL in seconds | `3600` |
| `KAFKA_BOOTSTRAP_SERVERS` | Kafka broker address inside Docker network | `kafka:29092` |
| `API_GATEWAY_PORT` | Exposed host port for `api-gateway` | `8080` |
| `USER_SERVICE_PORT` | Exposed host port for `user-service` | `8081` |
| `WALLET_SERVICE_PORT` | Exposed host port for `wallet-service` | `8082` |
| `TRANSACTION_SERVICE_PORT` | Exposed host port for `transaction-service` | `8083` |
| `NOTIFICATION_SERVICE_PORT` | Exposed host port for `notification-service` | `8084` |

### Frontend Environment (`frontend/.env.local`)
Copy `frontend/.env.example` to `frontend/.env.local`:

| Variable | Description | Default |
| --- | --- | --- |
| `LEDGERFLUX_API_GATEWAY_URL` | Base URL of `api-gateway` reached by Next.js server routes | `http://localhost:8080` |

---

## 11. Starting the Backend with Docker Compose

Run these commands in **Terminal 1 (PowerShell)** from the repository root (`D:\Projects\LedgerFlux`):

```powershell
cd D:\Projects\LedgerFlux
Copy-Item .env.example .env -ErrorAction SilentlyContinue
docker compose up --build -d
```

Check that all services pass their health checks (`postgres`, `kafka`, `user-service`, `wallet-service`, `transaction-service`, `notification-service`, `api-gateway`):

```powershell
docker compose ps
```

Verify the API Gateway readiness endpoint:

```powershell
Invoke-RestMethod http://localhost:8080/actuator/health
```

To stop the backend stack:

```powershell
docker compose down
```

*(Add `-v` only if you want to wipe PostgreSQL and Kafka volumes.)*

---

## 12. Running the Next.js Frontend Locally

Run these commands in **Terminal 2 (PowerShell)** from `D:\Projects\LedgerFlux\frontend`:

```powershell
cd D:\Projects\LedgerFlux\frontend
Copy-Item .env.example .env.local -ErrorAction SilentlyContinue
npm install
npm run dev
```

> **Windows ARM64 Note**: If Windows Application Control blocks `@next/swc-win32-arm64-msvc` when running Next.js, use the installed `@next/swc-wasm-nodejs` fallback with webpack (see [Troubleshooting](#21-troubleshooting)).

Open `http://localhost:3000` in your browser.

---

## 13. How to Run the Complete Application

1. **Terminal 1 (`D:\Projects\LedgerFlux`)**: Start infrastructure and all 5 microservices with `docker compose up --build -d`. Wait until `docker compose ps` shows `api-gateway` as `healthy` on port `8080`.
2. **Terminal 2 (`D:\Projects\LedgerFlux\frontend`)**: Ensure `frontend/.env.local` has `LEDGERFLUX_API_GATEWAY_URL=http://localhost:8080`, install dependencies (`npm install`), and start Next.js (`npm run dev`).
3. **Browser**: Navigate to `http://localhost:3000`. Unauthenticated requests redirect to `/login`; register a new account at `/register` to begin creating wallets and executing simulated transactions.

---

## 14. API Endpoint Documentation

All client requests enter through `api-gateway` at `http://localhost:8080` (and through the Next.js BFF at `http://localhost:3000/api/v1/*`). Protected endpoints require `Authorization: Bearer <accessToken>`.

### Authentication & Users (`user-service`)

| Method | Path | Auth | Request Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | `{ email, password, fullName }` | `201` `AuthResponse` (`userId`, `email`, `fullName`, `accessToken`, `expiresInSeconds`) |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` | `200` `AuthResponse` |
| `GET` | `/api/v1/users/me` | Bearer | — | `200` `UserProfileResponse` (`userId`, `email`, `fullName`, `status`, `createdAt`, `updatedAt`) |
| `PATCH` | `/api/v1/users/me` | Bearer | `{ fullName }` | `200` `UserProfileResponse` |

### Wallets & Financial Mutations (`wallet-service`)

| Method | Path | Auth | Required Headers | Request Body | Response |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/v1/wallets` | Bearer | — | `{ currency }` (3-letter ISO-4217) | `201` `WalletResponse` (`id`, `userId`, `currency`, `balance`, `status`, `createdAt`, `updatedAt`) |
| `GET` | `/api/v1/wallets` | Bearer | — | — | `200` `WalletResponse[]` |
| `GET` | `/api/v1/wallets/{walletId}` | Bearer | — | — | `200` `WalletResponse` |
| `POST` | `/api/v1/wallets/{walletId}/deposit` | Bearer | `Idempotency-Key` | `{ amount, description? }` | `200` `TransactionResponse` |
| `POST` | `/api/v1/wallets/{walletId}/withdraw` | Bearer | `Idempotency-Key` | `{ amount, description? }` | `200` `TransactionResponse` |
| `POST` | `/api/v1/transfers` | Bearer | `Idempotency-Key` | `{ sourceWalletId, targetWalletId, amount, description? }` | `200` `TransactionResponse` |

### Transaction History (`transaction-service`)

| Method | Path | Auth | Query Parameters | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/transactions` | Bearer | `type` (`DEPOSIT\|WITHDRAWAL\|TRANSFER`), `currency`, `walletId` (UUID), `from` (ISO-8601), `to` (ISO-8601), `page`, `size` (default 20, max 100) | `200` `PagedTransactionResponse` (`content`, `page`, `size`, `totalElements`, `totalPages`, `first`, `last`) |
| `GET` | `/api/v1/transactions/{id}` | Bearer | — | `200` `TransactionHistoryResponse` |

Standard error payloads across all services use `ApiErrorResponse`: `{ timestamp, status, error, message, path, correlationId }`.

---

## 15. Swagger / OpenAPI Access

Springdoc OpenAPI is aggregated on `api-gateway` (permitted without authentication in `api-gateway` `SecurityConfig`):
- **Swagger UI**: `http://localhost:8080/swagger-ui.html`
- **Aggregated Service Specs**:
  - `http://localhost:8080/user-service/v3/api-docs`
  - `http://localhost:8080/wallet-service/v3/api-docs`
  - `http://localhost:8080/transaction-service/v3/api-docs`

---

## 16. Authentication and JWT Security Flow

1. **Token Issuance**: `user-service` hashes passwords with BCrypt and mints HS256 JWTs containing `sub` (User UUID), `email`, `iss` (`https://auth.ledgerflux.local` by default), `iat`, and `exp`.
2. **Gateway & Service Validation**: `api-gateway` and downstream resource servers (`user-service`, `wallet-service`, `transaction-service`) validate the HS256 signature, issuer, non-expired `exp`, UUID `sub`, and non-blank `email` claim.
3. **Frontend BFF Session**:
   - Browser submits credentials to Next.js `/api/auth/login` or `/api/auth/register`.
   - Next.js forwards to `api-gateway`, extracts `accessToken`, and stores it in an `HttpOnly`, `SameSite=Lax` cookie (`ledgerflux_token`) without exposing the token to `localStorage` or client JavaScript.
   - `src/middleware.ts` protects `/dashboard`, `/wallets`, `/deposit`, `/withdraw`, `/transfer`, `/transactions`, and `/profile`.
   - `/api/v1/[...path]` reads the cookie server-side and attaches `Authorization: Bearer <token>`. On a `401` response, the cookie is cleared and the client redirects to `/login`.

---

## 17. Double-Entry Ledger, Idempotency, Concurrency & Financial Accuracy

- **Double-Entry Bookkeeping**: `DoubleEntryFactory` creates balanced `DEBIT` and `CREDIT` rows in `ledger_entries` for every transaction (`USER_WALLET`, `EXTERNAL_DEPOSIT_CLEARING`, `EXTERNAL_WITHDRAWAL_CLEARING`). Database triggers (`trg_ledger_entries_immutable`, `trg_ledger_transactions_immutable`) forbid `UPDATE` and `DELETE`.
- **Pessimistic Concurrency Control**: `WalletRepository.findByIdForUpdate` acquires `PESSIMISTIC_WRITE` row locks in PostgreSQL before balance mutations; transfers lock source and target wallets in deterministic UUID order to prevent deadlocks.
- **Idempotency**: `FinancialTransactionService` enforces a unique `(initiated_by_user_id, idempotency_key)` constraint and compares a SHA-256 `request_hash`. Replaying the exact same request returns the original `TransactionResponse` with `X-Idempotent-Replayed: true`; reusing a key with different parameters returns `409 IDEMPOTENCY_KEY_CONFLICT`.
- **Decimal Accuracy**: Backend `MoneyValidator` enforces ISO-4217 `defaultFractionDigits` and stores values as `NUMERIC(19, 4)`. Frontend [`money.ts`](frontend/src/lib/money.ts) uses `BigInt` scaled by `10,000n` for parsing, validation, comparison, and same-currency summation.

---

## 18. Running Backend and Frontend Tests

### Backend Tests (Maven + Testcontainers)
Requires **Docker** running (for PostgreSQL / Kafka Testcontainers). Run from `D:\Projects\LedgerFlux`:

```powershell
cd D:\Projects\LedgerFlux
mvn -B -pl ledgerflux-common,user-service,api-gateway,wallet-service,transaction-service,notification-service -am clean verify
```

### Frontend Unit Tests, Type-Check & Lint
Run from `D:\Projects\LedgerFlux\frontend`:

```powershell
cd D:\Projects\LedgerFlux\frontend
node --test src/lib/money.test.ts
npx tsc --noEmit
npm run lint
```

---

## 19. Production Build Instructions

### Backend Docker Images
Run from `D:\Projects\LedgerFlux`:

```powershell
cd D:\Projects\LedgerFlux
docker compose build
```

### Frontend Production Build
Run from `D:\Projects\LedgerFlux\frontend`:

```powershell
cd D:\Projects\LedgerFlux\frontend
npm run build
npm run start
```

On Windows ARM64 environments where Windows Application Control blocks native `.node` SWC binaries, build using the installed `@next/swc-wasm-nodejs` package and webpack:

```powershell
cd D:\Projects\LedgerFlux\frontend
$env:NEXT_TEST_WASM_DIR = "D:\Projects\LedgerFlux\frontend\node_modules\@next\swc-wasm-nodejs"
npx next build --webpack
```

---

## 20. Current Limitations and Future Improvements

### Current Limitations
- **Simulated Deposits & Withdrawals**: No external banking rails, ACH, or card integrations exist.
- **Transfers Require Recipient Wallet UUID**: `TransferRequest` accepts `targetWalletId` (UUID) only; no recipient lookup by email or handle exists.
- **No Backend Full-Text Search on Transactions**: `GET /api/v1/transactions` filters by `type`, `currency`, `walletId`, `from`, and `to`; the frontend quick search filters only the currently loaded page.
- **Limited Profile Editing**: `PATCH /api/v1/users/me` updates `fullName` only; password change and email update flows are not implemented.
- **No Refresh Token / Token Revocation**: JWTs are stateless (`expiresInSeconds`, default 3600s); logging out clears the browser's `HttpOnly` cookie.
- **No CORS on `api-gateway`**: Cross-origin browser requests directly to `:8080` are not configured; the Next.js BFF proxy handles same-origin communication.

### Future Improvements
- Recipient directory/alias lookup for peer-to-peer transfers.
- Server-side transaction search and CSV/PDF statement export.
- Refresh token rotation, password reset, and multi-factor authentication.
- Real-time notification delivery (WebSocket / SSE) backed by `notification-service`.
- End-to-end Playwright test suite covering authenticated user flows against the live API Gateway.

---

## 21. Troubleshooting

- **Docker / PostgreSQL `password authentication failed` or stale schema**:
  If you changed `POSTGRES_USER` or `POSTGRES_PASSWORD` in `.env` after creating volumes, reset volumes with `docker compose down -v` and `docker compose up -d`.
- **Kafka consumer lag or `kafka-init` exited**:
  `kafka-init` is a one-shot container that creates `wallet.transactions` and `wallet.transactions.dlt` and then exits (`Exited (0)` is expected). Check `docker compose logs kafka-init` if topics are missing.
- **Maven `mvn` fails integration tests**:
  Ensure Docker Desktop is running before executing `mvn clean verify`, as `OutboxKafkaIntegrationTest` and `NotificationServiceIntegrationTest` use Testcontainers.
- **Frontend `503 GATEWAY_UNAVAILABLE` on login/API calls**:
  Verify `api-gateway` is healthy on `http://localhost:8080/actuator/health` and `frontend/.env.local` sets `LEDGERFLUX_API_GATEWAY_URL=http://localhost:8080`.
- **Windows ARM64 `Failed to load SWC binary for win32/arm64` (Application Control policy)**:
  Use the WASM SWC fallback:
  ```powershell
  $env:NEXT_TEST_WASM_DIR = "D:\Projects\LedgerFlux\frontend\node_modules\@next\swc-wasm-nodejs"
  npx next build --webpack
  ```
- **`next/font` fails with `ENOTFOUND fonts.googleapis.com`**:
  `next/font/google` (`Inter` and `JetBrains Mono`) downloads font files during production builds; ensure outbound internet access is available when running `next build`.
