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

## Current Objective

- **Phase 2: User Management & Authentication**
- **Current Mission:** Phase 2, Mission 3 — Build `AuthModule`: Login Endpoint (`POST /auth/login`), Timing-Safe Password Verification, and JWT Issuance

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

## Outstanding Issues & Open Decisions

- **Test runner:** Proceeding with Vitest 4 (matches NestJS 12 ESM scaffold).
- **Dependencies not yet installed:** `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `@types/passport-jwt`, `@nestjs/swagger` (`@nestjs/jwt` coming in Mission 3; Passport/JWT guard in Mission 4).

## Next Mission

- Phase 2, Mission 4 — Protect Routes with Passport JWT Strategy, `JwtAuthGuard`, and User Profile Endpoint (`GET /users/me`)
