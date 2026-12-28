# Ledger

A personal expense tracking REST API built with **NestJS 12**, **TypeScript (ESM)**, **Prisma ORM 7**, and **PostgreSQL**.

Users can register, authenticate with JWTs, manage their own transaction categories, record income and expenses with exact decimal precision, filter/sort/paginate transaction history, and query aggregated financial analytics scoped strictly to their account.

---

## Tech Stack

- **Framework:** NestJS 12 (`@nestjs/platform-express`, ESM)
- **Language:** TypeScript 6 (`moduleResolution: nodenext`)
- **ORM & Database:** Prisma ORM 7 (`@prisma/adapter-pg`, `pg`) + PostgreSQL
- **Authentication:** Passport JWT (`@nestjs/passport`, `passport-jwt`, `@nestjs/jwt`) + `bcrypt`
- **Validation & Config:** `class-validator`, `class-transformer`, `@nestjs/config`
- **Testing & Quality:** Vitest 4, Supertest, `oxlint` (type-aware), Prettier
- **Dev Environment:** NixOS (`shell.nix` + direnv)

---

## Project Structure

```text
prisma/
  schema.prisma           # Data model (User, Category, Transaction, TransactionType)
  migrations/             # Versioned SQL migrations
prisma7.config.ts         # Prisma 7 CLI config (schema, migrations, DATABASE_URL)
src/
  config/                 # Environment validation (class-validator)
  prisma/                 # Global PrismaService (@prisma/adapter-pg) & PrismaModule
  users/                  # Registration & authenticated profile endpoints
  auth/                   # Login, JWT issuance, Passport strategy, JwtAuthGuard, @CurrentUser
  categories/             # Per-user category CRUD & safe delete protection
  transactions/           # Transaction CRUD, filtering, date ranges, pagination & sorting
  analytics/              # Summary, category breakdown, and monthly aggregations
  app.module.ts           # Root module (Config, Prisma, feature modules, Observe)
  main.ts                 # App bootstrap, ValidationPipe, shutdown hooks
```

---

## Local Setup

### Prerequisites
- Node.js 20+ and npm
- PostgreSQL (local or hosted)
- *(NixOS)* direnv or `nix-shell` — [shell.nix](shell.nix) provides `prisma-engines_7` and `openssl` and exports `PRISMA_SCHEMA_ENGINE_BINARY` and `PKG_CONFIG_PATH`.

### 1. Enter the dev environment & install dependencies

```bash
direnv allow   # or: nix-shell
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Generate a strong `JWT_SECRET` (minimum 32 characters required at startup):

```bash
openssl rand -base64 32
```

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |
| `PORT` | No | `3000` | Integer `1–65535` |
| `DATABASE_URL` | Yes | — | PostgreSQL connection URL (`postgres://` or `postgresql://`) |
| `JWT_SECRET` | Yes | — | Signing secret for HS256 JWTs (≥ 32 chars) |
| `JWT_EXPIRES_IN` | No | `1h` | Token lifetime (e.g., `15m`, `1h`) |

> **Note:** Startup validation rejects missing/invalid variables immediately and logs only property names and constraint errors — never raw values.

### 3. Run migrations & generate Prisma Client

```bash
npx prisma validate
npx prisma migrate dev      # local dev (requires CREATEDB on dev DB role, or shadowDatabaseUrl)
npx prisma generate         # outputs typed client to src/generated/prisma/
```

For production/CI environments, apply committed migrations with:

```bash
npx prisma migrate deploy
```

> `src/generated/prisma/` is gitignored and must be regenerated after cloning or changing `prisma/schema.prisma`.

### 4. Start the server

```bash
npm run start:dev     # watch mode (loads .env)
npm run start         # single run (loads .env)
npm run build         # compile to dist/
npm run start:prod    # run node dist/main (expects env vars from host)
```

---

## API Reference

All protected routes require:

```http
Authorization: Bearer <accessToken>
```

### Users & Auth

| Method | Path | Auth | Description | Status Codes |
|---|---|---|---|---|
| `GET` | `/` | Public | Starter root endpoint (`"Hello World!"`) | `200` |
| `POST` | `/users` | Public | Register a new user (`email`, `name`, `password`) | `201`, `400`, `409` |
| `POST` | `/auth/login` | Public | Authenticate and receive `{ accessToken, user }` | `200`, `400`, `401` |
| `GET` | `/users/me` | Bearer | Get authenticated user profile | `200`, `401` |
| `PATCH` | `/users/me` | Bearer | Update profile (`name` only; rejects `null`) | `200`, `400`, `401` |

### Categories

| Method | Path | Auth | Description | Status Codes |
|---|---|---|---|---|
| `POST` | `/categories` | Bearer | Create category (`name`, normalized lowercase/trimmed) | `201`, `400`, `401`, `409` |
| `GET` | `/categories` | Bearer | List current user's categories (`name asc`) | `200`, `401` |
| `GET` | `/categories/:id` | Bearer | Fetch one owned category | `200`, `401`, `404` |
| `PATCH` | `/categories/:id` | Bearer | Rename an owned category | `200`, `400`, `401`, `404`, `409` |
| `DELETE` | `/categories/:id` | Bearer | Delete an unused owned category | `204`, `401`, `404`, `409` |

### Transactions

| Method | Path | Auth | Description | Status Codes |
|---|---|---|---|---|
| `POST` | `/transactions` | Bearer | Create income/expense transaction | `201`, `400`, `401`, `404` |
| `GET` | `/transactions` | Bearer | List paginated, filtered, sorted transactions | `200`, `400`, `401` |
| `GET` | `/transactions/:id` | Bearer | Fetch one owned transaction | `200`, `401`, `404` |
| `PATCH` | `/transactions/:id` | Bearer | Update owned transaction fields (rejects `null`) | `200`, `400`, `401`, `404` |
| `DELETE` | `/transactions/:id` | Bearer | Delete an owned transaction | `204`, `401`, `404` |

**`GET /transactions` query parameters:**
- `type` — `INCOME` or `EXPENSE`
- `categoryId` — filter by category ID
- `from` / `to` — ISO date strings (`YYYY-MM-DD` `to` dates are extended to `23:59:59.999Z`; `from > to` returns `400`)
- `page` — integer `>= 1` (default `1`)
- `limit` — integer `1–100` (default `20`)
- `sortBy` — `date` (default), `amount`, or `createdAt`
- `sortOrder` — `desc` (default) or `asc`

Response envelope:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

### Analytics

| Method | Path | Auth | Query Params | Response |
|---|---|---|---|---|
| `GET` | `/analytics/summary` | Bearer | `from`, `to` | `{ totalIncome, totalExpenses, balance }` |
| `GET` | `/analytics/by-category` | Bearer | `from`, `to`, `type` (default `EXPENSE`) | `[{ categoryId, categoryName, total, count, percentage }]` |
| `GET` | `/analytics/monthly` | Bearer | `year` (`2000–2100`, default current UTC year) | `[{ month, income, expenses, net }]` |

All monetary values are returned as exact 2-decimal strings (e.g., `"1250.00"`).

---

## Engineering & Security Design

- **Strict input validation:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) prevents mass assignment and rejects unknown properties. Optional `PATCH` fields use `@ValidateIf` to reject explicit `null` values.
- **Timing-safe authentication:** Passwords are hashed asynchronously with `bcrypt` (cost `12`). Login always runs `bcrypt.compare` against a matching-cost dummy hash when an email isn't found and returns identical `401` errors to prevent account enumeration.
- **Authorization & IDOR protection:** Every query for categories, transactions, and analytics is scoped to `userId`. Foreign resources return `404` rather than `403`, and transaction writes verify the target `categoryId` belongs to the authenticated user.
- **Exact money arithmetic:** Transaction amounts use PostgreSQL `DECIMAL(12, 2)` and `Prisma.Decimal` in application logic (no floating-point math).
- **Database integrity:** `@@unique([userId, name])` enforces per-user category uniqueness; `onDelete: Restrict` prevents deleting categories referenced by transactions (`P2003` → `409 Conflict`). Composite indexes on `(userId, date)` and `(userId, categoryId)` support history and analytics queries.
- **Safe analytics queries:** Aggregations run in PostgreSQL via `groupBy` and parameterized `$queryRaw` (never `$queryRawUnsafe`), with batched category lookups (`Map`) to avoid N+1 queries.
- **No leaked secrets or hashes:** Explicit Prisma `select` clauses keep `password` out of responses; env validation errors never print `error.value`.
- **Optional observability:** `@nestjs/observe` is pre-wired in `AppModule` and remains inactive until `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` are configured via `npx @nestjs/observe link`.

---

## Scripts

```bash
npm run build       # Compile TypeScript via Nest CLI
npm run lint        # Run type-aware oxlint on src/ and test/
npm run format      # Format src/ and test/ with Prettier
npm test            # Run unit tests with Vitest
npm run test:cov    # Run unit tests with coverage
npm run test:e2e    # Run e2e tests with Vitest
```

---

## Potential Next Steps

- Global exception filter for a unified error response envelope and unmapped Prisma code fallback
- OpenAPI / Swagger documentation at `/docs` (`@nestjs/swagger`)
- Behavioral unit and end-to-end tests covering auth timing safety, `P2002`/`P2003`, IDOR checks, filtering, and analytics math
- Optional category reassignment (`DELETE /categories/:id?reassignTo=<id>`) using an interactive Prisma `$transaction`
