# Ledger — Learning Progress

## Project Baseline (Inspected)

- **Framework:** NestJS `^12.0.1` (`@nestjs/platform-express`), ESM (`"type": "module"`), TypeScript `^6.0.2`
- **ORM:** Prisma `^7.10.1` (`@prisma/client`, `@prisma/adapter-pg`, `pg` `^8.23.1`)
- **Testing:** Vitest `^4.1.2` (`vitest.config.ts`, `vitest.config.e2e.ts`) — note: project brief listed Jest
- **Linting / Formatting:** `oxlint` (`^1.58.0`) and `prettier` (`^3.4.2`)
- **Environment:** NixOS (`shell.nix` with `prisma-engines_7` and `openssl`, `.envrc` with `use nix`)
- **Existing Code:**
  - Default NestJS starter (`src/main.ts`, `src/app.module.ts`, `src/app.controller.ts`, `src/app.service.ts`)
  - Empty `src/prisma/prisma.module.ts` (does not export `PrismaService`) and `src/prisma/prisma.service.ts`
  - `prisma7.config.ts` and `prisma/schema.prisma` (contains initial `User` model)
  - Starter tests (`src/app.controller.spec.ts`, `src/prisma/prisma.service.spec.ts`, `test/app.e2e-spec.ts`)
  - `@nestjs/observe` wired in `src/app.module.ts`

## Completed Missions

- **Phase 1, Mission 1:** Verify Prisma 7, PostgreSQL, and Migration State — `prisma validate` passed with `prisma7.config.ts`, `CREATEDB` granted to local dev PostgreSQL role (resolved shadow DB error), initial migration created (`prisma/migrations/migration_lock.toml` verified), Prisma Client generated (`src/generated/prisma/client.ts` verified).
- **Phase 1, Mission 2:** Integrate Prisma 7 (`PrismaPg` Adapter) with NestJS Dependency Injection — `PrismaService` extends `PrismaClient` with `PrismaPg`, implements `OnModuleInit`/`OnModuleDestroy`; `PrismaModule` is `@Global()` and exports `PrismaService`; `src/main.ts` calls `app.enableShutdownHooks()`.
- **Phase 1, Mission 3:** Environment Configuration & Validation (`@nestjs/config`) — Installed `@nestjs/config`, `class-validator`, `class-transformer`; created `src/config/env.validation.ts` (safe error formatting without `error.value`); injected `ConfigService` in `PrismaService` and read `PORT` before `app.listen` in `src/main.ts`; fixed `.env.example`; user confirmed invalid-env checks fail fast as expected.

- **Phase 2, Mission 1:** Build the Users Module, Global `ValidationPipe`, and Registration DTO (`POST /users`) — global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) enabled in `src/main.ts`; `UsersModule` exports `UsersService` and is registered in `AppModule`; `CreateUserDto` validates and normalizes `email`/`name` and validates `password` without trimming; `UsersController` returns `UsersService.createUser(body)`.

- **Phase 2, Mission 2:** Hash Passwords with `bcrypt`, Persist Users via Prisma, and Handle Duplicate Emails (`409 Conflict`) — `bcrypt` moved to `dependencies`; `UsersService.createUser()` hashes asynchronously with `saltRounds = 12`, persists with `return await this.prismaService.user.create(...)`, uses explicit `select` to omit `password`, catches Prisma `P2002` → `ConflictException`, and re-throws unknown errors; `UsersController` stays HTTP-only.

- **Phase 2, Mission 3:** Build `AuthModule`: Login Endpoint (`POST /auth/login`), Timing-Safe Password Verification, and JWT Issuance — `JWT_SECRET` (≥32 chars) and `JWT_EXPIRES_IN` validated; `UsersService.findByEmailForAuth()` added; `AuthModule` uses `JwtModule.registerAsync`; `AuthService.login()` runs timing-safe `bcrypt.compare` with cost-12 dummy hash and signs `{ sub, email }`; `POST /auth/login` returns `200 OK`.

- **Phase 2, Mission 4:** Passport JWT Strategy, `JwtAuthGuard`, `@CurrentUser()`, and Profile Endpoints (`GET /users/me`, `PATCH /users/me`) — fixed `LoginDto` (`@IsNotEmpty()`), installed `@nestjs/passport`/`passport`/`passport-jwt`, wired `JwtStrategy` (DB lookup in `validate()`), `JwtAuthGuard`, `@CurrentUser()`, `UpdateUserDto` (`@ValidateIf` rejecting `null`), and protected `GET`/`PATCH /users/me`. **Phase 2 Complete.**

- **Phase 3, Mission 1:** Category Management (Full Vertical Slice) — `Category` model with required `userId`, `onDelete: Cascade`, and `@@unique([userId, name])`; migrated + client generated; class-level `JwtAuthGuard`; IDOR-safe CRUD (`POST`, `GET`, `GET :id`, `PATCH :id`, `DELETE :id` → `204`) with atomic `update`/`delete` (`P2025` → `404`, `P2002` → `409`); consistent `trim().toLowerCase()` normalization; specs mocked. **Phase 3 Complete.**

- **Phase 4, Mission 1:** Transactions Schema (`Decimal(12, 2)`, `TransactionType`, `onDelete: Cascade` on User, `onDelete: Restrict` on Category, composite indexes `[userId, date]` & `[userId, categoryId]`), safe category deletion (`P2003` → `409`, `P2025` typo fixed), cross-user `categoryId` ownership check, and full IDOR-safe CRUD. Build/test/lint confirmed green.

- **Phase 4, Mission 2:** Filtering, Date Ranges, Pagination & Sorting — `QueryTransactionDto` (`@IsOptional`, `@Type(() => Number)`, `@Max(100)` on `limit`, allowlisted `sortBy`/`sortOrder`); `findAll()` handles bare `YYYY-MM-DD` end-of-day UTC, rejects `from > to`, applies `{ id: 'desc' }` tie-breaker, runs `findMany` + `count` in `$transaction([...])`, and returns `{ data, meta }`. **Phase 4 Complete.**

- **Phase 5, Mission 1:** Financial Analytics (Full Vertical Slice) — `AnalyticsModule` (`summary`, `by-category`, `monthly`) using PostgreSQL `groupBy`, exact `Prisma.Decimal` math, `Map` join avoiding N+1, safe parameterized `$queryRaw` with half-open UTC year range, `grandTotal.isZero()` guard, DTO inheritance, and mocked specs. **Phase 5 Complete.**

## Current Objective

- **Phase 6: Engineering Quality & Production Readiness**
- **Current Mission:** Phase 6, Mission 1 — Centralized Global Exception Filter & Swagger / OpenAPI Documentation

## Concepts Learned

- Prisma 7 separates CLI config (`prisma7.config.ts`) from data modeling (`prisma/schema.prisma`) and requires an explicit generator `output` path (`src/generated/prisma`).
- `prisma migrate dev` uses a temporary shadow database to detect drift and generate migrations (requiring `CREATEDB` on local dev roles or `shadowDatabaseUrl`), whereas `prisma migrate deploy` applies existing SQL files without a shadow database.
- `prisma generate` is run explicitly in Prisma 7 to produce the typed client under `src/generated/prisma/`.
- Terminal sandboxes with `no_new_privs` block `sudo` privilege escalation.
- Wrapping `PrismaClient` in a single `@Injectable()` `PrismaService` ensures one shared connection pool across the app, and `app.enableShutdownHooks()` is required for `OnModuleDestroy` to run on `SIGTERM`/`SIGINT`.
- Never call `new ConfigService()` manually inside a provider (breaks DI and test mocking); always inject it via constructor and read `app.get(ConfigService)` before `app.listen()`.
- Never call `error.toString()` when formatting `class-validator` errors for env vars because it prints `error.value` (potential secret leak).
- Global `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`, and `transform: true` blocks mass assignment and unknown fields before controller handlers run.
- Always `return` service calls from NestJS controllers so responses aren't empty and async errors/rejections don't become floating Promises.
- `@Transform` handlers must guard `typeof value === 'string'` so malformed JSON types produce `400`, not `500`.
- Password hashing must use async `await bcrypt.hash(...)` (never `hashSync`), runtime packages belong in `dependencies` (not `devDependencies`), Prisma `P2002` handling belongs in the service (not the controller), `return await` is required inside `try/catch` to catch rejections, and explicit `select` prevents leaking `password` hashes.
- Always run `bcrypt.compare` against a matching-cost dummy hash when a user isn't found (prevents timing-based email enumeration), return `200 OK` on login, sign only minimal non-secret claims (`{ sub, email }`), and use `JwtModule.registerAsync` with `ConfigService`.
- Passport `JwtStrategy.validate()` loads the user from the DB on every request so deleted users' unexpired tokens are immediately rejected; `@ValidateIf((_, v) => v !== undefined)` prevents `PATCH` requests from passing `null` through `@IsOptional()`.
- Unit tests (`Test.createTestingModule`) build an isolated DI container without `@Global()` modules, so every constructor dependency needs a `{ provide, useValue }` mock with `vi.fn()`.
- Composite unique constraints (`@@unique([userId, name])`) enforce per-user uniqueness atomically and index `userId` as the leading column; IDOR-safe scoping (`where: { id, userId }`) returns `404` instead of `403`.
- Financial amounts must use `Decimal` (`@db.Decimal(12, 2)`), never `Float`; foreign keys only prove a referenced row exists, not ownership (`ensureCategoryOwnership` prevents cross-user FK injection); `onDelete: Restrict` triggers `P2003` when deleting in-use categories.
- Database transactions (`prisma.$transaction`) provide atomic all-or-nothing writes and consistent multi-query reads; query params are always strings (`@Type(() => Number)`), `limit` must be capped (`@Max(100)`), `sortBy`/`sortOrder` must be allowlisted, and offset pagination needs a deterministic tie-breaker (`{ id: 'desc' }`).
- Aggregate in PostgreSQL (`groupBy`, safe parameterized `$queryRaw`), never sum rows in JS; keep arithmetic in `Prisma.Decimal` and avoid N+1 by batch-fetching related category names into a `Map`.

## Outstanding Issues & Open Decisions

- **Minor optional polish:** Early-return `[]` when `catIds.length === 0` in `AnalyticsService.getByCategory`, add `$transaction: vi.fn()` to `transactions.service.spec.ts`, remove unused `MinLength` import in category DTOs, remove unused `import { create } from 'domain'` in `users.service.spec.ts`, add `findFirst: vi.fn()` to `categories.service.spec.ts`, guard empty `PATCH /users/me`, extract `publicUserSelect`, remove unused `name?: string` on `JwtPayload`, align `JWT_EXPIRES_IN` default (`'1h'` vs `'15m'`).
- **Optional bonus:** `?reassignTo=<categoryId>` atomic transaction on `DELETE /categories/:id`.
- **Pace:** Compact vertical-slice missions across Phase 6.
- **Test runner:** Proceeding with Vitest 4 (matches NestJS 12 ESM scaffold).

## Next Mission

- Phase 6, Mission 2 — Focused Behavioral Unit & E2E Tests, Security Review, and README Documentation
