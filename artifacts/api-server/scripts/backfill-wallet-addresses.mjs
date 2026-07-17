/**
 * One-time backfill: compute and store wallet_address for any contributor
 * whose row has wallet_address = null.
 *
 * Run from repo root:
 *   node artifacts/api-server/scripts/backfill-wallet-addresses.mjs
 */
import { keccak256, toBytes, getAddress } from "viem";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL ?? "https://nbadfcwjnetgchwapuux.supabase.co";
const supabaseKey = process.env.SUPABASE_SECRET_KEY;
if (!supabaseKey) throw new Error("SUPABASE_SECRET_KEY env var is required");

const supabase = createClient(supabaseUrl, supabaseKey);

function deriveWalletAddress(userId) {
  const hash = keccak256(toBytes(userId));
  return getAddress(`0x${hash.slice(-40)}`);
}

const { data: users, error } = await supabase
  .from("users")
  .select("id, display_name, wallet_address")
  .eq("account_type", "contributor")
  .is("wallet_address", null);

if (error) { console.error("Query failed:", error.message); process.exit(1); }
console.log(`Found ${users?.length ?? 0} contributor(s) with missing wallet_address`);

for (const user of users ?? []) {
  const wallet_address = deriveWalletAddress(user.id);
  const { error: updateErr } = await supabase
    .from("users")
    .update({ wallet_address })
    .eq("id", user.id);
  if (updateErr) {
    console.error(`✗ ${user.display_name} (${user.id}): ${updateErr.message}`);
  } else {
    console.log(`✓ ${user.display_name} → ${wallet_address}`);
  }
}
console.log("Done.");
