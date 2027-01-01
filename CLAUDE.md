# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Monorepo layout

```
back/   Fastify 5 + Prisma 7 + PostgreSQL + Redis + MinIO (TypeScript)
front/  React 19 + Vite + TanStack Router/Query + Zustand + react-three-fiber
deploy/ Docker Compose (compose.yaml for Traefik, dokploy/ for Dokploy PaaS)
docs/   Plans & specs (gitignored)
```

Backend and frontend are independent npm projects — there is no root `package.json`. Always `cd back` or `cd front` before running scripts.

## Common commands

### Backend (`cd back`)

Scripts go through [Wireit](https://github.com/google/wireit), which caches based on file globs. If a build seems stuck on a "no work to do" cache hit, `npm run clean:wireit`.

| | |
|---|---|
| `npm run dev` | Dev server with hot reload (`node -r @swc-node/register`) on **port 3001**, watches `src/main/**/*.ts` |
| `npm run build` | Type-check then SWC transpile to `lib/` |
| `npm test` | Run all Jest tests (unit + e2e), `--runInBand` |
| `npm run test:unit` | Unit tests only (pure-domain logic in `src/test/unit/`) |
| `npm run test:e2e` | E2E tests (hit a real Postgres — see below) |
| `npm run lint` | Biome lint on `src/main` |
| `npm run validate` | depcheck + ncu + build + lint + cover (CI-equivalent) |
| `npm run prisma:migrate:dev` | Create/apply migrations against dev DB |
| `npm run prisma:migrate:dev:test` | Same against `.env.test` DB |
| `npm run db:seed` | Run `prisma/seed.ts` |
| `npm run prisma:studio` | Visual DB browser |

Run a single Jest test file: `npx jest -c src/test/jest.config.ts path/to/file.test.ts`. Add `-t "name fragment"` to filter by test name.

**E2E tests require a running Postgres** with a `gachapon_test` database reachable via the `DATABASE_URL` in `back/.env.test`. `globalSetup.ts` runs `prisma migrate deploy` once per run on a template database, and `setupDatabase.ts` copies it before **each test file** (and flushes Redis), so files never see each other's rows — there's no Docker spin-up inside the test runner. Spin up Postgres beforehand with `cd deploy && docker compose --profile db up -d` (needs `docker network create proxy` once — the compose file declares `proxy` as external), then `deploy/create-test-db.sh` creates the test DB.

### Frontend (`cd front`)

| | |
|---|---|
| `npm run dev` | Vite dev server on **port 4269** (not the 5173 Vite default) |
| `npm run build` | `tsc -b && vite build`, followed by `scripts/prerender-seo.mjs` |
| `npm run lint` | Biome lint on `src` |
| `npm test` | Vitest, pure logic only (battle replay and log, team draft, formation, card stats, spell lines) — no component tests |
| `npm run check:i18n` | i18n guards: fr/en key parity, every literal `t()` key resolves, no hardcoded French, guard self-test |

### Pre-commit

A single root hook (`.husky/pre-commit`, activated via `core.hooksPath` by the `prepare` script of either package on `npm install`) runs Biome **on the staged files only** — the codebase has pre-existing lint errors, so a full-package lint would block every commit. `back/` staged additionally runs the unit tests (no e2e, no DB needed); staged `front/src/` files additionally run `npm run check:i18n`. E2E tests run in CI / `npm run validate` only.

## Workflow

- **Before writing any frontend UI**, check `front/src/components/ui/` first (see the UI toolkit section below). Never hand-roll a button, modal, dropdown, toast, or form control.
- **Run `npm run lint` (Biome) in the package you touched** before considering a change done. Biome auto-fixes most style issues: `npx biome check --write src`.
- **After editing `back/prisma/schema.prisma`**: create a migration with `npm run prisma:migrate:dev` (never hand-write SQL files into `prisma/migrations/`), then `npm run prisma:generate` if types look stale.
  - **Exception — enum changes**: `prisma migrate dev` fails here (non-interactive environment, or it asks for a reset), so a migration that adds or renames an enum value is hand-written in `prisma/migrations/<timestamp>_<name>/migration.sql`, in Prisma's format. Add a value with `ALTER TYPE "X" ADD VALUE 'NEW';`; rename one with `ALTER TYPE "X" RENAME VALUE 'OLD' TO 'NEW';`, never drop and recreate the type (Prisma's generated diff does, and loses every row carrying the old value). If a `GlobalConfig` key follows the old name, rename it in the same migration (the config bootstrap is create-only). Then `npx prisma generate`, and apply on both DBs with `npx prisma migrate deploy` (dev, then `.env.test`). Keep schema changes and data migrations in separate migrations.
- **When adding a backend service/domain/repo**, update **both** `types/application/ioc.ts` and `awilix-ioc-container.ts` in the same change.
- **New API surface** = route (`interfaces/http/fastify/routes/`) + Zod schema + domain method + (front) `src/api/*.api.ts` wrapper + `src/queries/use*.ts` hook. Keep all layers consistent rather than shortcutting one.

## Backend architecture

The backend follows a layered DI architecture with **Awilix** wiring everything in one place.

```
src/main/
  application/   loadConfig + Awilix IoC bootstrap + startApp
  domain/        Pure business logic, one folder per bounded context
                 (gacha, combat, campaign, tower, raid, equipment, skills,
                  prestige, orders, alchemy, quests, wagers, team, …;
                  the weekly challenge lives in campaign/);
                  content/ holds code-defined game content (cards roster,
                  monsters, spells, skill/shop/campaign definitions)
  infra/         Adapters: orm/, auth/, config/, redis/, storage/, mail/, http/, logger/, i18n/
  interfaces/    Inbound: http/fastify/{routes,plugins,schemas,errors}/ + ws/ws-manager
  types/         Mirrors src/main/ — all interfaces live here, not next to impls
```

**IoC container** — `application/ioc/awilix/awilix-ioc-container.ts` registers every class as a singleton. Domains and repos receive their dependencies by destructuring the typed `IocContainer` cradle in their constructor:

```ts
constructor({ postgresOrm, userRepository, configService }: IocContainer) { … }
```

The container type lives in `types/application/ioc.ts` — **adding a new service means adding it both there and in `awilix-ioc-container.ts`**. Fastify gets the container via `fastify.iocContainer` (set on the instance, see `fastify-http-server.ts`), and route handlers destructure from there.

**Request flow**: `interfaces/http/fastify/routes/<feature>/index.ts` → calls `domain/<feature>/<feature>.domain.ts` → which uses one or more `infra/orm/repositories/*.repository.ts`. Routes use `fastify-type-provider-zod` for I/O validation. Auth is gated by `onRequest: [fastify.verifySessionCookie]` (see `plugins/jwt.plugin.ts`) — that decorator accepts either an `X-API-Key` header **or** the `access_token` cookie.

**Errors**: throw `@hapi/boom` errors from domains/repos. The Fastify error handler in `interfaces/http/fastify/errors/` normalizes Prisma, Fastify, and Boom errors into HTTP responses.

**Transactions**: `postgresOrm.executeWithTransactionClient(fn, { isolationLevel: 'Serializable', … })` for write paths that race (e.g., gacha pulls). Domains retry on Prisma `P2034` serialization errors — `gacha.domain.ts` is the canonical example.

**Prisma client is generated to `src/generated/`** (non-default), referenced as `../../../generated/client`. After editing `prisma/schema.prisma`, run `npm run prisma:generate` (or it runs automatically as a wireit dependency of `build:check-typedefs`). Prisma is wrapped with a `normalizerExtension` that lowercases emails on every query — don't bypass it.

**WebSocket** — `interfaces/ws/ws-manager.ts` is a module-level singleton (`wsManager`), not in the IoC container. Routes call `wsManager.notify(userId, …)` for per-user pushes and `wsManager.broadcast(…)` for the live feed. WS connections are registered via `routes/ws`.

**Config** — `application/config.ts` reads env via Zod. `back/.env` and `back/.env.local` are loaded relative to `src/main/base-dir`. **The deploy/docker world uses `deploy/.env`** (separate file, consumed by `docker compose`). Don't confuse them.

**Dynamic config** — All economy tunables (token regen, pity, dust rates, variant rates, XP curve, card costs, combat costs) live in the `GlobalConfig` DB table and are read via `configService.getMany(...)` rather than env vars. The single source of defaults is `DEFAULTS` in `infra/config/config.service.ts` (create-only bootstrap fills the table at startup — there is no seed file for it). Variant rates are in **percentage points** (3 = 3%). XP is scaled by `xp.gainMult` (every combat and pull) and additionally by `xp.sweepMult` (campaign/tower sweeps, "Combat multiple" in the UI). The full set is exposed to the front via public `GET /economy/config`, consumed by `useEconomyConfig()` — never hardcode economy formulas or values in the front.

## Frontend architecture

Routing is **TanStack Router with file-based + autogenerated routes**:

```
src/routes/
  __root.tsx                root layout, loads user from auth store
  _authenticated.tsx        guard that redirects unauth'd users
  _authenticated/*.tsx      member-only pages (play, collection, shop, …)
  _admin.tsx                guard for SUPER_ADMIN
  _admin/admin.*.tsx        admin pages
  index.tsx, about.tsx, …   public pages
```

`routeTree.gen.ts` is generated by `@tanstack/router-plugin/vite` — **don't edit it by hand**.

Data layer:
- `src/api/*.ts` — thin `fetch` wrappers per resource, all going through `src/api/fetchWithAuth.ts` (handles 401 → silent refresh → retry).
- `src/queries/use*.ts` — React Query hooks built on top of the api layer. Components consume these, never `fetch` directly.
- `src/stores/` — Zustand stores for client-only state (`auth.store`, `authDialog.store`, `levelUp.store`, `rewardReveal.store`, `achievementUnlock.store`, `guestSaveDialog.store`, `graphics.store`).

3D / animation lives in `src/components/machine/`. Machines are registered in `machineRegistry.ts` under a stable id, each lazy-loaded and exposing a `MachineHandle` ref with `startAnimation()`. Currently: `none`, `gashapon` and its alternative designs `station`, `diner`, `cat`, `christmas` (one `Body` + one `Tank` passed to `gashapon/createGashapon.tsx`, sharing its physics and run; the chute stays where `addChuteExit` expects it), `claw`, `greenhouse`, `arcade`, `clockwork`; `/play` shows the player's own choice (`User.machine`, `null` = `gashapon`, also the fallback when a machine fails to load). The others are earned: catalogue and unlock rules in `back/src/main/domain/content/machines.definitions.ts` (shop, seasonal shop, or progression), ownership in `UserMachine`, granted on `GET /machines` and before a prestige wipe; shop prices are `MACHINE` items of `shop.definitions.ts`, shipped by data migration. A new machine also needs its picture in `front/src/assets/data/machine/<id>.webp` (`machines.test.ts` checks the three lists agree). A new machine reuses `type/shared/`: `useMachineRun` + `addLeap`/`addChuteExit` (`machineRun.ts`) for the run and the final leap to the camera, `MachineRig` and the materials, bulbs and chute of `parts.tsx`. Every pull then opens a capsule in `machine/capsule/` (`CapsuleStage.tsx`): `choreography.ts` holds the gsap timelines (one arrival per capsule kind), `CapsuleShell.tsx` the way each kind opens, `KindDebris.tsx`/`CapsuleLight.tsx` its particles and light, `capsuleConfig.ts` the per-rarity tuning; replay any of them from the admin capsule lab. `useSceneWarmup.ts` compiles every shader before the first beat: a material or texture added mid-sequence freezes a frame. Capsules always open in two whole halves, never shatter. Every back drawn in 3D goes through `useCardBackTexture()` (`CapsuleCards.tsx`), the player's chosen back; reveal effects start from the card's centre and never rely on what the back shows. The 3D cards land at the exact size of the `RevealGrid` pile (384 px, `HANDOFF_WIDTH`), keep both in sync. Lighting is built in-scene (`StudioLights.tsx`): never use drei's `Environment preset`, it fetches an HDR from a CDN and crashes the canvas when that fails. The bloom pass turns any infinite or NaN pixel into a full black frame: guard shader divisions and `pow` of a possibly negative base. The play page picks a machine, plays the animation, then reveals the cards by itself (no button) in `reveal/RevealGrid.tsx`: `revealChoreography.ts` holds one gsap act per rarity/finish (everything starts from the card's centre: `ignite` charges it, then it explodes, bigger with each rarity, and each one throws its own matter), `revealFx.ts` its canvas effects. Every sound is synthesised, no audio file: `capsule/sounds.ts` is the catalogue (all in D major), `capsule/synth.ts` the voices, `capsuleAudio.play(name)` the only entry point; a sound is fired in the same gsap callback as the image it belongs to. The public `/dev-reveal` route plays any capsule, rarity and the machine without logging in, and has a board with one button per sound (a new sound needs its label in `common:devReveal.sounds`).

**Battle boards, campaign map and tower climb** share one 3D scenery kit, `src/components/battle/grid/`. `boardThemes.ts` holds the look of each theme (18 themes: 14 used by the campaign only, the 4 tower ones also by chapters 21-24; the back decides which chapter or tower gets which, in `encounter-boards.ts`), `scenery/` builds it (`layout.ts` places the props and holds the densities, `props/` the models), `combat/` draws the units, moves and spell effects. The same `Scenery` serves `campaign/TrailScene.tsx` (chapter trail) and `tower/ClimbScene.tsx` (one wall kit per tower in `tower/architecture/`); pass it `view` so it draws only what the camera shows. `/campaign` opens on a **pre-rendered** continent: re-run `front/scripts/world-map/render.mjs` when a theme's scenery or the chapter order changes. Locked chapters show its ink sketch, masked per chapter from `owners.png`. The images in `assets/images/{biomes,towers}/` are pre-rendered too.
- Quality tiers (`quality.ts`: `full`, `simple`, `light`) follow the device and the player's setting (`graphics.store`, Auto / High / Light in Settings, per device); sharpness then drops by itself when frames drag. New scenery must stay cheap in `light`.
- Never re-render the r3f `Canvas` on a combat tick: it resizes the canvas and redraws the still shadows.
- Units show the cut-out character `<code>-cut.webp`, stored beside the card's other formats, on a ring in their side's colour; without that image the whole card is drawn. A new card or monster needs its cut-out from `back/scripts/cards-cutout.py`, checked by eye before upload.

**Card face** — `shared/tcg-card/TcgCardFace.tsx` with one SVG frame per rarity (`CardFrame.tsx`), the same everywhere, combat included. Monsters have no rarity: pass `monsterFrame(boss)` instead of borrowing one. `cardName.ts` splits long names into name + title so that all names keep one size.

**Alchemy** — `components/alchemy/scene/` is the 3D cauldron, `transmute/acts.ts` one act per obtained rarity, `alchemyAudio.ts` its own synthesised sounds. The dev-only `/dev-alchemy` route plays the four rarities without an account.

**Power and equipment workshop** — one power formula, `gridUnitPower` (back, `combat/grid/grid-power.ts`), mirrored by `computePower` (`utils/cardStats.ts`): damage per second times effective HP, crit, penetration and lifesteal included. It drives the collection, teams, recommended fights, leaderboard and the workshop; regenerate `card-power.json` when it changes. In the workshop, `buildScore` (`utils/equipWorkshop.ts`) weighs the same two halves by build, and by archetype for the recommended one (`OFFENSE_SHARE`, measured in simulation; equal parts would give the power itself): the sort, the badge of each piece (in points) and "Recommended gear" all read that one number.

SEO postbuild — `scripts/prerender-seo.mjs` rewrites per-route `<title>`/`<meta>` into static `dist/<locale>/<route>/index.html` files after `vite build`, once per locale. The React app is **not** rendered headlessly; only metadata is pre-baked. Routes that need SEO must be declared in `scripts/seo-routes.mjs`; `npm run check:seo` checks the output.

**Page weight** — keep heavy libraries out of the entry chunk: MUI pickers, Scalar, leva and the 3D are lazy; forms and routes import `zod/v4-mini`, not `zod`; skill icons go through `SkillIcon` (a new tree icon is added to its static map, otherwise the whole of lucide is fetched). Card backs shown as tiles use `cardBackThumb()`: a new back also needs `card-back/thumb/<code>.webp` (360 px, `card-backs.test.ts` checks it). Long grids mount in steps with `useProgressiveCount`. API responses are compressed by `compress.plugin.ts`, assets by nginx (`gzip_static`, `/assets/` cached one year).

### i18n (FR/EN)

The site is bilingual with **react-i18next**: every URL is prefixed by its locale (`/fr/...`, `/en/...`), set as the router `basepath` in `main.tsx` from the first path segment. There is no page at `/`: nginx (`front/deploy/conf/nginx.conf`) 302s it to `/fr` or `/en` from the locale cookie, and the front writes that cookie (`persistLocaleCookie`) — both sides must agree. English is the default. `useLocale()` (`src/i18n/useLocale.ts`) switches language with a hard navigation and saves the preference on the account (it drives transactional email language).
- Strings live in `src/i18n/locales/{fr,en}/<namespace>.json` (one namespace per feature, registered in `src/i18n/index.ts`). **Every key goes in both files in the same change** — `check:i18n:parity` fails otherwise.
- Only the URL's language is downloaded: a new namespace goes in both `src/i18n/resources.fr.ts` and `resources.en.ts`.
- Code-defined game content (cards, monsters, spells, skills, sets, towers…) carries its own `…Fr`/`…En` texts in `back/src/main/domain/content/*.definitions.ts`; the API localizes from the request locale. Reuse that vocabulary instead of inventing a translation.

## Frontend UI toolkit — reuse `front/src/components/ui/`

**Always build UI from these primitives.** If a primitive is missing a variant or prop, extend the primitive (add a CVA variant) rather than rolling a one-off. If a recurring need has no primitive yet, add one here so the site stays uniform.

| Primitive | Exports & key API |
|---|---|
| `button.tsx` | `Button` — `variant`: default·destructive·outline·secondary·ghost·link·gradient·pill·…, `size`: default·sm·lg·icon·icon-sm·pill, `asChild` (Radix Slot) |
| `input.tsx` | `Input`, `TextArea`, `Select` (Radix, `options[]`/`clearable`), `Checkbox` |
| `card.tsx` | `Card`, `CardHeader/Footer/Title/Description/Content` |
| `popup.tsx` | `Popup` — centered modal (Radix Dialog), `size`: default·lg·xl; `PopupTitle` takes `icon`/`subtitle` |
| `sheet.tsx` | `Sheet` — slide-in panel, `side`: top·bottom·left·right (default right) |
| `popover.tsx` | `PopoverRoot/Trigger/Content/Anchor/Close/Arrow` (Radix) |
| `tooltip.tsx` | `Tooltip` — infobulle au survol/focus (Radix, délai 150 ms) : `content`, `side`, `delayDuration` ; préférer à l'attribut `title` |
| `dropdownMenu.tsx` | Styled Radix DropdownMenu parts (`DropdownMenuCustomContent`, `…Item`, `…CheckboxItem`, …) — compose with raw `DropdownMenu.Root/Trigger` |
| `dropdownFilter.tsx` | `DropdownFilter` (default export) — filter menu: `filters[] {id,label,checked,icon,colorClass}`, `onFilterChange`, `onClear` |
| `segmentedControl.tsx` | `SegmentedControl<T>` — generic tabs: `options[]`, `value`, `onChange`, `stretch` |
| `multiSelect.tsx` | `MultiSelect` — searchable multi-pick: `options[]`, `value[]`, `onChange`, `maxSelected` |
| `switch.tsx` / `label.tsx` | `Switch` (Radix), `Label` |
| `datePicker.tsx` / `timePicker.tsx` | `DatePicker` / `TimePicker` — MUI X wrapped in Tailwind styling (24h clock) |
| `toast.tsx` / `toaster.tsx` | Radix Toast primitives + `Toaster` (mounted once at app root) — don't use directly, go through `useToast()` |
| `badge.tsx` | `Badge` — `variant`: neutral·primary·success·danger·warning·info and one per rarity (common…legendary), `size`: default·sm |
| `listRow.tsx` | `listRowVariants` (CVA, `tone`) — row styling for lists |
| `sectionHeading.tsx` | `SectionLabel`, `PanelTitle` — section/panel headings (`as`, `size`) |
| `emptyState.tsx` | `EmptyState` — `icon`, `title`, `action`, children |
| `pagination.tsx` | `Pagination` — `page`, `pageCount`, `onPageChange`; hidden when everything fits on one page |
| `priceButton.tsx` | `PriceButton` — buy button priced in `DUST`/`GOLD`: `amount`, `buying`, `bought` |
| `numberStepper.tsx` | `NumberStepper` — bounded integer input: `value`, `onChange`, `min`, `max`, `step` |
| `selectMulti.tsx` | `SelectMulti` — multi-select looking like `Select` (trigger + checked list); `multiSelect.tsx` is the searchable variant |
| `actionBar.tsx` | `ActionBar`, `ActionBarDangerButton` — dark bar stuck to the bottom of the screen for a bulk selection and its action; place it after the list it drives |
| `rewardChest.tsx` | `ChestButton`, `ChestBurst`, `ChestRewardTile`, `ChestGlow`, `useCountUp` — the reward-chest reveal shared by the "Welcome back" popup and the wandering-monster loot |
| `fieldInfo.tsx` / `formField.tsx` | `FieldInfo` (TanStack Form errors), `FormField` (layout wrapper) — always via the TanStack Form factory below |

**Forms — TanStack Form via the app factory.** Use `useAppForm` from `src/hooks/formConfig.tsx` (built with `createFormHook`); it pre-registers field components (Input, Password, Select, Number, DatePicker, TimePicker, Checkbox, TextArea, ColorPicker, Toggle, FileInput) and a `SubmitButton`. Field components render `<FieldInfo field={field} />` for errors. Do **not** introduce react-hook-form. Example consumer: `components/admin/cards/CreateCardSheet.tsx`.

**Toasts.** `const { toast } = useToast()` (from `src/hooks/useToast.ts`, Zustand-backed) then `toast({ title, message, severity })` — severities from `constants/ui.constant.ts` `TOAST_SEVERITY`. Typically called in React Query mutation callbacks (see `src/queries/useSkills.ts`).

**Icons**: `lucide-react` everywhere, sized with `className="h-4 w-4"`. **Dates**: `dayjs` (+UTC) with helpers in `src/libs/utils.ts`. **UI copy** goes through `t()` in both languages (see i18n above); French uses *tu*, match existing tone/wording.

### Styling

- **Tailwind CSS v4, CSS-first config** — no `tailwind.config.js`. The `@theme` block lives in `src/styles/_globals.css` (single CSS entry, imported in `main.tsx`). No SCSS, no CSS Modules, no BEM.
- **Design tokens** are CSS custom properties in `src/styles/_colors.css` (`--primary` amber, `--background`, `--card`, `--text`, `--border`, rarity colors `--rarity-*`, shadows) mapped to Tailwind utilities in `_globals.css` — so use `bg-card`, `text-primary`, `border-border`, `text-text-light`, etc. **Never hardcode hex values or raw `bg-white`/`gray-*` classes** for themed surfaces; add a token if one is missing.
- **`cn()` from `src/libs/utils.ts`** (twMerge + clsx) for all conditional/merged classNames; **CVA** (`class-variance-authority`) for component variants — follow `button.tsx` as the template.
- Radius scale lives in `src/styles/_variables.css` (`--radius-sm…2xl`).

## Conventions

- **Biome** is the linter/formatter for both packages (single quotes, no semicolons, space indent; config in `back/biome.json` / `front/biome.json`). Backend Biome rules enforce no barrel files, no re-export-all, no unused vars/imports, mandatory `await` on async fns.
- **Filenames**: backend uses `kebab-case.ts`; frontend mixes `PascalCase.tsx` for components and `camelCase.ts` for utilities/api/store files. UI primitives import with explicit extension (`from '../ui/button.tsx'`).
- **Generated code is not linted**: `back/src/generated/**` and `back/src/test/**` are excluded from Biome.
- **Domain logic stays pure**. Side effects (DB, HTTP, time) come from injected dependencies — that's why the unit tests in `src/test/unit/` can run without any infrastructure while e2e tests boot the full app via `helpers/build-test-app.ts`.
- **Server state via React Query, client state via Zustand.** Don't mirror server data into Zustand stores; invalidate/refetch queries instead.

## Things that bite

- The frontend dev port is **4269**, not the Vite default. The backend dev port is **3001**, not the `3000` fallback baked into `config.ts` — `vite.config.ts` proxies `/auth` to `localhost:3001`, so `back/.env` must set `PORT=3001` or OAuth callbacks break.
- **Local dev runs on `gachapon.localhost`, not `localhost`.** Cookies ignore the port, and `access_token`/`refresh_token` are generic names other local projects also use, so on bare `localhost` they overwrite each other's sessions. Open `http://gachapon.localhost:4269`; `CORS_ORIGIN`/`FRONT_URL` (back) and `VITE_API_URL` (front) point there, and the back rejects `localhost:4269`. Chrome/Firefox resolve `*.localhost` to 127.0.0.1 with no `/etc/hosts` edit. Local OAuth needs the `gachapon.localhost:3001` callbacks registered with Google/Discord.
- Frontend uses `VITE_API_URL` (build-time, baked into the bundle) — changing it requires a rebuild, not just a restart.
- `back/.env*` and `deploy/.env*` are different files for different worlds. Migrating a config var means touching both if it's needed in prod.
- **npm 11+ blocks lifecycle scripts by default.** A bare `npm install` leaves Prisma without its engines and bcrypt/esbuild/swc without native binaries — everything fails at runtime, not at install. Unblock once per package: `npm install-scripts approve @prisma/engines @swc/core bcrypt esbuild prisma unrs-resolver` in `back/`, `npm install-scripts approve esbuild @swc/core` in `front/`.
- `deploy/compose.yaml` declares the `proxy` network as **external** — `docker compose up` fails until `docker network create proxy` has been run once.
- Mailpit sits behind `--profile dev`, not `--profile db`. Bring up both (`--profile db --profile dev`) or every transactional email (verification, password reset) fails against a dead SMTP.
- **No MinIO service in `deploy/compose.yaml`.** Seeded cards carry object keys (`staging/cards/humans/<id>.png`, see `domain/content/cards.definitions.ts`) resolved against `MINIO_ENDPOINT`, so card art 404s locally. `MinioClient` is lazy — nothing fails at boot, images just don't render.
- `prisma migrate status` reports `0 applied, 0 pending` under Prisma 7 + `prisma.config.ts` even when every migration is applied. Check the actual tables rather than trusting it.
- When adding a new domain/repo, you must update **both** `types/application/ioc.ts` and `awilix-ioc-container.ts`, or DI resolution will throw at startup.
- The pre-commit hook lives at the repo root (`.husky/pre-commit`) and only fires for packages with staged files. If it doesn't run at all, `core.hooksPath` isn't set — run `npm install` in `back/` or `front/` (their `prepare` script wires it).
- `docs/` is gitignored (see `.gitignore`); don't expect to commit specs there.
- **Guest mode** — `User.role` can be `GUEST` (created by `POST /auth/guest`, `email` is `null`, the requested address lives in `pendingEmail` until verified). Social routers (`teams`, `wagers`, `raids`, `api-keys`) and the guest-excluded solo features (`orders`, `alchemy`, `return-bonus`, `prestige`) add `fastify.addHook('preHandler', fastify.forbidGuest)`: **any new social router must do the same**, and its routes must authenticate in `onRequest` (the guard lets requests without `request.user` through). Front: gate every social `useQuery` with `enabled: !isGuest` (`useIsGuest()` from `auth.store`), or a guest page load fires `GUEST_FORBIDDEN` toasts. Never `user.email.toLowerCase()` without a null check.
- **Anything a payment or a reward depends on is read inside the transaction.** A balance, level, cap or "already claimed" flag read before `executeWithTransactionClient` opens is not protected by `Serializable`: a second request sent at the same time commits in between and the action pays twice. Re-read it with `tx`, or write with a conditional `updateMany` and check `count`, and wrap the whole thing in `retryOnSerialization` (`domain/shared/`), otherwise the losing request answers 500. A refused action must also leave nothing to re-roll: check the price before drawing any chance. `src/test/e2e/security/` replays these races deterministically with `raceDuring` (`helpers/race.ts`): add a case there for each new spend or claim.
- **Variants are finishes, not cards.** `UserCard` is unique on `(userId, cardId)`: pulling a BRILLIANT/HOLOGRAPHIC adds one copy (`quantity`, so a duplicate for ascension) and unlocks the finish in `UserCard.finishes` (NORMAL is implicit, never stored). `displayedFinish` is purely visual; stats multiply every unlocked finish (`domain/collection/finishes.ts`, served to the front as `economy.card.finishMult`). Every card grant goes through `userCardRepository.upsertInTx`, which returns `{ wasDuplicate, newFinish }`. `GachaPull.variant` and `DuelTransfer.variant` still exist — they record what was pulled, not what is owned. Duel locks are per `cardId`; the last copy of a card with a finish can't be recycled.
- **Combat runs on the grid engine (`domain/combat/grid/`), and its rules are constants.** `DEFAULT_GRID_RULES` (`grid-rules.ts`: element advantage ×1.15 and +15 crit points, disadvantage ×0.85, defense threshold, 90 s timeout, energy) is not `GlobalConfig`: every encounter is tuned against it. Changing a rule means refitting all content with `npx tsx scripts/grid-fit-content.ts all`, then `validate`, then `freeze`. `/economy/config` serves these values to the front under `combat.*`. Rarity multipliers (`GRID_RARITY_MULT` in `grid-card-stats.ts`: rare ×1.18, epic ×1.45, legendary ×1.75) were raised for epic and legendary without refitting the enemies, on purpose: the reference player keeps the old values (`CALIBRATION_RARITY_MULT` in `test/helpers/grid-calibration.ts`), so a later refit does not cancel the gain. Epic and legendary spells follow the same principle: ready at the start of the fight (`startEnergy` = `cost`), one single direction each (damage, control, protection, healing, rally or summons), 3 effects at most and ATK/SPD cuts never above 70 % at the last palier (`spell-catalog.test.ts` enforces both; on a boss those cuts stop at 40 %, `bossStatDownMaxPct`, a cap no lower rarity reaches), outside the budget band of the other rarities, tuned so that a legendary at level 20 or an epic at level 30 is worth a rare at level 50 (supports a notch above, so that their figures clearly beat those of common supports); the reference player keeps the former ones (`test/helpers/calibration-spells.ts`). Chapters and tower floors 21-25 are the exception: they are fitted on the current values, with a team of epics and legendaries (`SUMMIT_TEAMS`). Prestige stays tied to chapter 20 (`PRESTIGE_CHAPTER`), not to the last chapter. Raising `GRID_STAT_REFERENCE` HP breaks the spell budget.
- **Enemy content lives in code, not in the DB.** Monsters, bosses, totems and their spells are in `domain/content/monsters/`; `encounters.ts` builds each fight from chapter/stage or element/floor. Each campaign stage and tower floor has its own board, drawn in turn from the 20 of `combat/grid/board.ts` (`encounter-boards.ts`: chapter 1 stays on `plain`, chapter bosses take a large board, the wandering monster `arena`); raid and training dummy stay on `plain`. The fit plays each fight on its board, so changing a board assignment means refitting; the theme set in the same file is only visual. `encounter-scales.ts` is **generated** by `grid-fit-content.ts` — never hand-edit it. `grid-content-frozen.test.ts` pins the content and `content-loot-frozen.test.ts` pins shipped loot (150 first stages, tower floors 1-10): a deliberate rebalance regenerates the fixture on purpose. `CampaignStage` / `TowerFloor` rows only carry labels and loot (`content/{campaign,tower}.definitions.ts`); deploys never reseed, so new stages/floors still ship as a data migration. Loot past 15-10 / floor 10 is capped (gold/XP) — endgame pays in rarities; farm dust alone keeps climbing on the campaign curve, and towers pay more farm dust than campaign stages of the same enemy power (`FARM_DUST` in `tower.definitions.ts`). `energy-pack-pricing.test.ts` keeps the energy pack price per point above 1.4× the best farm (campaign and towers).
- **A card's combat identity comes from the roster, keyed by its code.** `Card.code` is derived from the image filename (`rosterCodeOf`, e.g. `…/HUM-037.png`); `content/card-roster.ts` (generated by `scripts/build-card-roster.mjs`) gives rarity, archetype and element, `combat/grid/grid-card-stats.ts` the base stats, `content/spells/` the spell. There are no base-stat columns: the API computes `baseHp…baseSpd` with `cardBaseStats(code)`. A card without a roster code has no stats and cannot fight. On every card write the repository forces element, archetype and rarity from the roster (`rosterOverrides`), and the drop weight follows a forced rarity — pulls are weighted by `dropWeight`, not by rarity.
- **The card workbook is local, in `tcg-kit/` at the repo root** (gitignored, copied from the external drive): `tcg_kit.xlsx`, sheet Production, is the source of truth for each card's rarity, archetype and element, with its dated backups beside it; `tcg-kit/cards_final/` holds the source art. `back/scripts/build-cards-data.py` reads both to regenerate `cards-data.json`, then `build-card-roster.mjs` writes `card-roster.ts`.
- **Teams are 5 cards placed on hexes** (`UserCombatTeam.cells`, default placement in `grid/formation.ts`). The front mirrors three server behaviours and is held to them by fixtures written by server scripts — regenerate them when the server side changes: default placement (`scripts/grid-formation-fixture.ts`), card stats and power (`scripts/grid-card-power-fixture.ts`), battle replay (`scripts/grid-replay-fixture.ts`).
- **Raid HP are `BigInt` columns and plain numbers in the domain.** `raid.baseHpPerMember` defaults to the generated `RAID_HP_PER_MEMBER`, and `teamPoints.damagePerPoint` follows it. An unreleased raid data migration must carry the same figures as the content (`raid/raid-migration.test.ts` fails otherwise).
- **Player progression can be simulated.** `npx tsx scripts/progression-sim.ts [players] [days] [scenario]` (in `back/`, no DB) plays whole accounts with the real domain rules; behaviour hypotheses are in `scripts/progression/profiles.ts`, values to compare in `scenarios.ts`. `scripts/progression-meta.ts sets|cartes` ranks sets and cards at equal power. Run them before changing an economy or set value; a set value also means refitting the encounters, since the reference player wears sets.
- **The skill tree is seeded, and deploys never reseed.** `prisma/seed/skills.ts` is the source of truth (texts in `content/skills.definitions.ts`); `skills-seed.test.ts` pins the node and point totals and enforces one `effectType` per tree and no overlapping nodes. Any tree change ships as a **convergent data migration generated from the seed** (nodes matched by branch + `nameFr`, removed ones deleted, levels/edges rewritten, invested points refunded, "tree reset" notice raised) — hand-written `UPDATE`s by name left orphan nodes in production. Orders, alchemy and the wandering monster are unlocked by tree nodes (`domain/skills/feature-unlocks.ts`). A new effect type needs the enum value, its mapping in `skill-effects.domain.ts` (`UserUpgradeEffects`) and its front description/formatter in `constants/skills.constant.ts` + `skills.json`.
- **The equipment catalog ships by migration too.** `prisma/seed` alone left staging/prod with zero pieces (campaign drops silently gave nothing). A catalog change ships as a convergent data migration, like the skill tree (`20261203100000_catalogue_equipement`); a drop with no candidate is logged. E2E `globalSetup.ts` empties `Equipment` so tests own their fixtures (`helpers/equipment-fixture-slots.ts`).
- **Who owns an email** is decided in one place: `classifyEmailOwner` (`domain/auth/email-ownership.ts`). An OAuth-only account (`passwordHash` null) counts as verified even without `emailVerifiedAt`; only a never-verified *password* account with an expired token may be deleted. Don't reintroduce ad-hoc `findByEmail` + `deleteUnverifiedByEmail` logic.
- **Card backs live in code** (`domain/content/card-backs.definitions.ts`): a code names both the DB row (`UserCardBack.code`, `User.cardBack`) and the image (`front/src/assets/data/card-back/<code>.webp`), so never rename one. Earned backs are granted on each `GET /card-backs` from the player's progress, and `PrestigeDomain` grants them before its wipe: a new unlock rule based on wiped data needs nothing more. Backs on sale are `COSMETIC` shop items with `value.cardBack` (seed + data migration). `RESERVE` backs stay hidden until a row is granted. The base back (`trefle`, shown when `User.cardBack` is `null`) is not in the catalog: the front picks it (`BASE_CARD_BACK` in `cardBacks.constant.ts`).
