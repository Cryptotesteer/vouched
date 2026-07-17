---
name: Vouched project
description: Key facts, addresses, and decisions for the Vouched onchain credentialing platform on Monad testnet
---

## Deployed contract
- **VouchedCredential.sol** at `0x082e9feF122B4437B9284E52d546eb1524936C15` on Monad testnet (chain ID 10143)
- Deployment tx: `0xb3c9c93254777dafe7d95051972509f6b5ab47114a1e2cea449d407b6016a41d`
- Owner / signer: `0x65097d7E885A7eE864a92301A1280e59BAb95c7e` (backend wallet)
- Broadcast data at: `contracts/broadcast/Deploy.s.sol/10143/run-latest.json`

## Supabase setup
- Project ref: `nbadfcwjnetgchwapuux`
- URL: `https://nbadfcwjnetgchwapuux.supabase.co`
- Migration SQL: `contracts/supabase-migration.sql` — must be run manually in Supabase dashboard since we have no DB password or PAT

**Why:** supabase-js cannot execute DDL; Management API requires PAT (not service role key); direct postgres requires DB password — user must run the migration SQL file manually.

## Env vars needed
- `CONTRACT_ADDRESS=0x082e9feF122B4437B9284E52d546eb1524936C15` ✅ set
- `SUPABASE_URL=https://nbadfcwjnetgchwapuux.supabase.co` ✅ set
- `VITE_SUPABASE_URL=https://nbadfcwjnetgchwapuux.supabase.co` ✅ set (non-secret, for Vite frontend)
- `BACKEND_WALLET_ADDRESS=0x65097d7E885A7eE864a92301A1280e59BAb95c7e` ✅ set
- `BACKEND_WALLET_PRIVATE_KEY` ✅ secret set
- `SUPABASE_PUBLISHABLE_KEY` ✅ secret set (backend only)
- `VITE_SUPABASE_ANON_KEY` ✅ secret set (same value as SUPABASE_PUBLISHABLE_KEY, VITE_ prefix required for browser)
- `SUPABASE_SECRET_KEY` ✅ secret set
- `SESSION_SECRET` ✅ secret set

## Architecture
- Backend wallet signs all `issueCredential(contributor, project, description, evidenceHash)` txns
- No wallet connect — users enter wallet address as text
- Supabase for off-chain data; service role key bypasses RLS
- Gas: estimate + 10% buffer (Monad charges on gas_limit not gas used)
- Evidence hash = `keccak256(evidenceUrl)` computed at submission

## Auth (Supabase Auth)
- Email + password via `supabase.auth.signUp` / `signInWithPassword`
- Auth uid is used as the `id` in the `users` table — `POST /api/users` accepts optional `id` field to pin this
- Session persists via Supabase localStorage (built-in, no extra work)
- After login: fetch `/api/users/{uid}` to get `account_type`, route contributor → `/contributors/{id}`, project → `/admin`
- Password reset: `resetPasswordForEmail(email, { redirectTo: .../reset-password })` → user clicks link → `updateUser({ password })`
- AuthContext in `src/lib/auth.tsx`; Supabase client in `src/lib/supabase.ts`
- **Why two keys:** `SUPABASE_PUBLISHABLE_KEY` is for the Node API server; `VITE_SUPABASE_ANON_KEY` is the same value but needs the VITE_ prefix to be bundled into browser code by Vite

## Foundry gotcha
- `vm.envUint("BACKEND_WALLET_PRIVATE_KEY")` requires `0x` prefix — use `--private-key $PK` CLI flag instead
- Deploy script uses `vm.startBroadcast()` without key arg (relies on CLI `--private-key`)
- Always prefix shell commands: `export PATH="$HOME/.foundry/bin:$PATH"`

## API server
- Routes in `artifacts/api-server/src/routes/`
- Zod schema names: `CreateUserBody`, `GetUserResponse`, `CreateUserResponse`, `ListUsersResponse`, `GetProjectResponse`, `CreateProjectResponse`, `ListProjectsResponse`, `GetContributionResponse`, `CreateContributionResponse`, `IssueCredentialResponse`, `ListContributionsResponse`, `GetStatsResponse`

## Frontend (design)
- Dark theme, Monad purple `#836EF9`, Plus Jakarta Sans + Spline Sans Mono typography
- `useToast` shim added to `src/components/ui/toast.tsx` wrapping sonner — design subagent used `useToast` hook pattern which wasn't exported
- Deep imports from `@workspace/api-client-react/src/generated/api.schemas` don't work — inline types instead
