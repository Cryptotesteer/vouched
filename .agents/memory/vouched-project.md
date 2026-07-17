---
name: Vouched project
description: Key facts, addresses, and decisions for the Vouched onchain credentialing platform on Monad mainnet
---

## Deployed contract
- **VouchedCredential.sol** at `0x082e9feF122B4437B9284E52d546eb1524936C15` on **Monad mainnet** (chain ID 143)
- Mainnet deployment tx: `0xf7c81fe…`, block 88250236, cost 0.0953 MON
- Same address exists on testnet (chain 10143) from prior deploy at same deployer nonce
- Owner / signer: `0x65097d7E885A7eE864a92301A1280e59BAb95c7e` (backend wallet)
- RPC: `rpc.monad.xyz`, explorer: `monadexplorer.com`

## Supabase setup
- Project ref: `nbadfcwjnetgchwapuux`
- URL: `https://nbadfcwjnetgchwapuux.supabase.co`
- Migration SQL: `contracts/supabase-migration.sql` — must be run manually in Supabase dashboard (no DB password / PAT available)
- **Required manual SQL** (if not yet applied):
  ```sql
  ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_address text;
  ALTER TABLE projects ADD COLUMN IF NOT EXISTS color text;
  ```
- **Why:** supabase-js cannot execute DDL; Management API requires PAT (not service role key); direct postgres requires DB password.

## Supabase Storage buckets
- `avatars` and `logos` buckets must be **public**
- The upload route calls `createBucket({ public: true })` then `updateBucket({ public: true })` on failure — this ensures existing private buckets are promoted
- If images are broken on a fresh deployment, check Supabase dashboard → Storage → bucket settings and confirm both are public
- **Why:** `getPublicUrl` always constructs a URL regardless of bucket visibility; images silently return 403 if the bucket is private

## Image error handling pattern
All `<img>` tags that load user-uploaded content use the "layered" pattern:
```tsx
<div className="relative ... overflow-hidden">
  {url && <img src={url} ... className="absolute inset-0 ..." onError={(e) => { e.currentTarget.style.display = "none"; }} />}
  <FallbackIcon />  {/* always rendered under the image */}
</div>
```
**Why:** avoids useState overhead; if image loads it covers the icon; if it 404s, onError hides the img and the icon shows through.

## Auth pattern
- Email + password via Supabase Auth
- Auth uid pinned to `users.id` at creation — `POST /api/users` accepts optional `id` field (server-side only)
- **TypeScript note:** `UserInput` generated type omits `id` and `admin_email`; `ProjectInput` omits `admin_email` — cast `data` to `any` in register.tsx when passing these fields
- After login: fetch `/api/users/{uid}` → route contributor → `/contributors/{id}`, project → `/admin`
- Session persists via Supabase localStorage
- AuthContext in `src/lib/auth.tsx`

## Access control
- `/projects/:id` is publicly accessible — shows "Issued Credentials" tab to all visitors
- Pending Review tab + approve/reject buttons are **owner-only** (`isOwner = user?.id === project.owner_id`)
- `/contribute` shows auth gate card immediately when not logged in (no form until authenticated)
- `/admin` redirects non-project-account users to home

## Env vars needed
- `CONTRACT_ADDRESS=0x082e9feF122B4437B9284E52d546eb1524936C15` ✅ set
- `SUPABASE_URL=https://nbadfcwjnetgchwapuux.supabase.co` ✅ set
- `VITE_SUPABASE_URL=https://nbadfcwjnetgchwapuux.supabase.co` ✅ set
- `BACKEND_WALLET_ADDRESS=0x65097d7E885A7eE864a92301A1280e59BAb95c7e` ✅ set
- `BACKEND_WALLET_PRIVATE_KEY` ✅ secret
- `SUPABASE_PUBLISHABLE_KEY` ✅ secret (backend)
- `VITE_SUPABASE_ANON_KEY` ✅ secret (same value as SUPABASE_PUBLISHABLE_KEY, VITE_ prefix for browser bundle)
- `SUPABASE_SECRET_KEY` ✅ secret
- `SESSION_SECRET` ✅ secret

## Architecture
- Backend wallet signs all `issueCredential(contributor, project, description, evidenceHash)` txns
- No wallet connect — contributors get a deterministic Ethereum address from `keccak256(uuid)` at registration
- Gas: estimate + 10% buffer (Monad charges on gas_limit not gas used)
- Evidence hash = `keccak256(evidenceUrl)` computed at submission
- Supabase for off-chain data; service role key bypasses RLS

## Foundry gotcha
- `vm.envUint("BACKEND_WALLET_PRIVATE_KEY")` requires `0x` prefix — use `--private-key $PK` CLI flag instead
- Always prefix shell commands: `export PATH="$HOME/.foundry/bin:$PATH"`

## API server
- Routes in `artifacts/api-server/src/routes/`
- Key Zod schema names: `CreateUserBody`, `ListProjectsResponse`, `ListProjectsResponseItem`, `IssueCredentialResponse`, `ListContributionsResponse`, `GetStatsResponse`
- `logo_url` and `color` ARE in `ListProjectsResponseItem` Zod schema but NOT in the orval-generated `Project` TypeScript interface — use `(project as any).color` / `(project as any).logo_url` until types are regenerated

## Frontend
- Dark theme, Monad purple `#836EF9`, Plus Jakarta Sans + Spline Sans Mono typography
- Mobile nav: "Home" removed (logo links home), "Explore" = compass icon only, profile = avatar bubble (initials) + name hidden on mobile, sign-out = icon only on mobile
- `useToast` shim in `src/components/ui/toast.tsx` wrapping sonner
- Deep imports from `@workspace/api-client-react/src/generated/api.schemas` don't work — inline types instead
- `useListXxx({ query: { enabled: ... } })` without `queryKey` causes TS2741 — use conditional params or skip enabled entirely
- Activity feed polls every 30s via `setInterval` in home.tsx `useEffect`; `activityKey` state bumped on each fetch drives fade-in animation

## API gotchas
- Empty string passed as UUID column filter causes Supabase 500 — always guard: `if (typeof x === "string" && x.length > 0)`
- 24h resubmission guard in contributions POST checks `status IN ('pending','issued')` within 24h window before creating new row
- Issue route: NO intermediate status step — contribution stays "pending" until chain confirms, then atomically flips to "issued". On chain failure status stays "pending" (admin can retry). This is the only safe design.
- `wallet_address` is derived deterministically: `keccak256(toBytes(userId)) → last 20 bytes → checksummed address`. Route falls back to this if DB value is null. `lib/startup.ts` backfills all null values on every boot.
- Approve button must use inline `style={{ background: '#836EF9', color: '#fff' }}` — Tailwind `bg-primary` can render as white box on the admin page due to unresolved `--primary-border` CSS variable in the default Button variant
- After issuing a credential, invalidate `getListContributionsQueryKey({})`, `getListContributionsQueryKey({ status: 'issued' })`, AND `getListUsersQueryKey()` — not just the project+pending key — so passport cards update on home/profile pages without a reload
- `projects.ts` and `users.ts` need `as any` cast on `parsed.data` — generated Zod schemas omit fields like `admin_email`, `x_handle`, `color`, `role_title` that the routes use

## Live URLs
- Dev: Replit preview
- Production: `https://voucheed.replit.app`
- GitHub: `https://github.com/Cryptotesteer/vouched`
