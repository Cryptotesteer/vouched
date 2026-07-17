/**
 * Startup migrations / self-healing checks.
 * Called once at boot — safe to run on every restart.
 */
import { supabase } from "./supabase.js";
import { deriveWalletAddress } from "./chain.js";
import { logger } from "./logger.js";

/**
 * Ensure every contributor has a stored wallet_address.
 * If any row is null (can happen if the row was inserted before the column
 * was added, or via a legacy code path), compute it deterministically and
 * persist it so the issue route always has a valid address to work with.
 */
export async function backfillMissingWalletAddresses(): Promise<void> {
  const { data: users, error } = await supabase
    .from("users")
    .select("id, display_name")
    .eq("account_type", "contributor")
    .is("wallet_address", null);

  if (error) {
    logger.warn({ error }, "startup: could not query for missing wallet addresses");
    return;
  }

  if (!users || users.length === 0) return;

  logger.info({ count: users.length }, "startup: backfilling missing wallet addresses");

  for (const user of users) {
    const wallet_address = deriveWalletAddress(user.id);
    const { error: updateErr } = await supabase
      .from("users")
      .update({ wallet_address })
      .eq("id", user.id);

    if (updateErr) {
      logger.error({ userId: user.id, updateErr }, "startup: failed to backfill wallet address");
    } else {
      logger.info({ userId: user.id, display_name: user.display_name, wallet_address }, "startup: wallet address backfilled");
    }
  }
}
