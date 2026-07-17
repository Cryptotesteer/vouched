# Vouched

Vouched is a Web3 credentialing platform where project admins issue immutable, onchain proof-of-work credentials to contributors on Monad testnet. No wallet connection is needed — all blockchain transactions are signed by a backend wallet.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port from env)
- `pnpm --filter @workspace/vouched-app run dev` — run the frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- Required env: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (secret), `SUPABASE_SECRET_KEY` (secret)
- Required env: `CONTRACT_ADDRESS` — deployed VouchedCredential contract on Monad testnet
- Required env: `BACKEND_WALLET_ADDRESS`, `BACKEND_WALLET_PRIVATE_KEY` (secret)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + Supabase (data layer)
- Blockchain: Monad Testnet (chain ID 10143), viem for signing
- Smart contracts: Foundry + OpenZeppelin (in `contracts/`)
- Validation: Zod (`zod/v4`), Orval codegen from OpenAPI spec
- Frontend: React + Vite + TailwindCSS + React Query

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth)
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod validation schemas
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/chain.ts` — viem client + onchain issuance logic
- `artifacts/api-server/src/lib/supabase.ts` — Supabase client (service role)
- `artifacts/vouched-app/src/` — React frontend
- `contracts/src/VouchedCredential.sol` — smart contract
- `contracts/script/Deploy.s.sol` — Foundry deploy script
- `contracts/supabase-migration.sql` — run this in Supabase SQL editor to create tables

## Architecture decisions

- Backend wallet owns the smart contract and signs all `issueCredential` transactions — no user wallet connect needed
- Supabase used for off-chain data (users, projects, contributions); service role key on backend bypasses RLS
- Evidence URL is keccak256-hashed at contribution submission time and stored onchain as `bytes32 evidenceHash`
- Gas is estimated with a 10% buffer (Monad charges on gas_limit, not gas used)
- Contract: `VouchedCredential.sol` — ownable, sequential credential IDs, `CredentialIssued` event indexed for querying

## Product

- **Contributors** register with their wallet address and submit contributions with evidence URLs
- **Project admins** review contributions and issue onchain credentials with one click
- Every credential mints a permanent record on Monad testnet and returns a tx hash for verification
- The platform dashboard shows live stats and a recent credentials feed

## User preferences

- Backend wallet signs all txns — no wallet connect in the frontend
- Supabase for off-chain data, Monad testnet for onchain credentials
- Smart contract code must follow best practices (hackathon build, real judges)

## Gotchas

- Run `contracts/supabase-migration.sql` in the Supabase SQL editor before using the API
- After deploying the contract, set `CONTRACT_ADDRESS` env var and restart the API server
- Monad charges gas on `gas_limit` not gas used — always set tight limits with a small buffer
- `SUPABASE_URL` must be the base URL (no `/rest/v1/` suffix) — supabase-js adds the path
- After any OpenAPI spec change, run `pnpm --filter @workspace/api-spec run codegen` before touching routes

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- MONSKILLS installed at `.agents/skills/monskill/`
- Monad testnet RPC: `https://testnet-rpc.monad.xyz` | Explorer: `https://testnet.monadexplorer.com`
- Contract verification API: `https://agents.devnads.com/v1/verify`
