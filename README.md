# Vouched

> **Immutable, onchain proof-of-work credentials for Web3 community contributors — on Monad testnet.**

Developers have GitHub. Community contributors have Vouched.

Vouched lets Web3 projects verify contributor work onchain, giving community managers, moderators, ambassadors, and creators a living, independently verifiable work history. No wallet required for contributors — a single backend wallet handles all signing.

---

## What it does

- **Contributors** register a profile (name, photo, role, bio, social links) and submit work claims (evidence URL + description) to any project on the platform.
- **Projects** review pending submissions and approve or reject them via a dashboard. Approval triggers a real onchain transaction on Monad testnet that permanently records the credential.
- **Project Passport cards** aggregate a contributor's verified credentials per project into a flippable card — front shows identity and count, back shows the full timeline with links to each transaction on MonadScan.
- **Explorer** lets anyone browse contributors and projects without logging in.
- **Public profiles** are fully open — a recruiter or project can verify someone's credentials with zero friction.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript |
| Routing | Wouter |
| Styling | Tailwind CSS + shadcn/ui |
| Auth | Supabase Auth (email + password) |
| Database | Supabase (PostgreSQL) |
| API | Node.js + Express (TypeScript, ESBuild) |
| Onchain | Viem — writes to a deployed Solidity contract on Monad testnet |
| Type safety | Zod schemas shared between frontend and backend via a local workspace package |
| Monorepo | pnpm workspaces |

---

## Monorepo structure

```
/
├── artifacts/
│   ├── vouched-app/          # React frontend (Vite)
│   │   └── src/
│   │       ├── pages/        # Route-level components
│   │       ├── components/   # Shared UI (layout, passport card, etc.)
│   │       └── lib/          # Supabase client, auth context
│   └── api-server/           # Express REST API
│       └── src/
│           ├── routes/       # users, projects, contributions, upload
│           └── lib/          # Supabase client, onchain issuance (viem)
├── lib/
│   ├── api-zod/              # Shared Zod request/response schemas
│   └── api-client-react/     # React Query hooks generated from api-zod
└── pnpm-workspace.yaml
```

---

## Smart contract

**`VouchedCredential.sol`** — deployed at `0x082e9feF122B4437B9284E52d546eb1524936C15` on Monad testnet (chain ID 10143).

`issueCredential(address contributor, string project, string description, bytes32 evidenceHash)` — called by the backend wallet when a project approves a submission. Returns a `credentialId` stored onchain permanently.

View issued credentials on [MonadScan](https://testnet.monadexplorer.com/address/0x082e9feF122B4437B9284E52d546eb1524936C15).

---

## Running locally

### Prerequisites

- Node.js 20+
- pnpm 9+
- A Supabase project
- A funded Monad testnet wallet (for the backend signer)

### 1. Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/vouched.git
cd vouched
pnpm install
```

### 2. Set environment variables

Create `.env` files (never commit these):

**`artifacts/api-server/.env`**
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your-supabase-service-role-key
BACKEND_WALLET_PRIVATE_KEY=0xyour-private-key
CONTRACT_ADDRESS=0x082e9feF122B4437B9284E52d546eb1524936C15
SESSION_SECRET=any-random-string
```

**`artifacts/vouched-app/.env`**
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Set up Supabase

Run these in your Supabase SQL editor:

```sql
-- Users table
create table users (
  id uuid primary key,
  display_name text not null,
  account_type text not null check (account_type in ('contributor', 'project')),
  bio text,
  avatar_url text,
  role_title text,
  contact_x text,
  contact_discord text,
  contact_telegram text,
  contact_email text,
  admin_email text,
  wallet_address text,
  created_at timestamptz default now()
);

-- Projects table
create table projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  owner_id uuid references users(id),
  logo_url text,
  admin_email text,
  website_url text,
  x_handle text,
  color text,
  created_at timestamptz default now()
);

-- Contributions table
create table contributions (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid references users(id),
  project_id uuid references projects(id),
  description text not null,
  evidence_url text not null,
  evidence_hash text,
  status text not null default 'pending' check (status in ('pending','approved','issued','rejected')),
  tx_hash text,
  credential_id_onchain integer,
  updated_at timestamptz,
  created_at timestamptz default now()
);
```

Also add an `avatars` and `logos` storage bucket in Supabase Storage (set to public).

### 4. Start development servers

```bash
# Terminal 1 — API server (port from $PORT env var)
pnpm --filter @workspace/api-server run dev

# Terminal 2 — Frontend (port from $PORT env var)
pnpm --filter @workspace/vouched-app run dev
```

---

## Key environment variables reference

| Variable | Where | Purpose |
|---|---|---|
| `SUPABASE_URL` | api-server | Supabase project URL |
| `SUPABASE_SECRET_KEY` | api-server | Service role key (server-only) |
| `BACKEND_WALLET_PRIVATE_KEY` | api-server | Signs all onchain transactions |
| `CONTRACT_ADDRESS` | api-server | Deployed VouchedCredential address |
| `SESSION_SECRET` | api-server | Express session signing |
| `VITE_SUPABASE_URL` | vouched-app | Supabase project URL (client) |
| `VITE_SUPABASE_ANON_KEY` | vouched-app | Supabase anon key (client) |

> **Security**: `BACKEND_WALLET_PRIVATE_KEY` and `SUPABASE_SECRET_KEY` must never be committed or exposed to the frontend.

---

## Live demo

[https://voucheed.replit.app](https://voucheed.replit.app)

---

## License

MIT
