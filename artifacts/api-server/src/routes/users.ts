import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase.js";
import { CreateUserBody, CreateUserResponse, GetUserResponse, ListUsersResponse } from "@workspace/api-zod";
import { keccak256, toBytes, getAddress } from "viem";

/**
 * Derive a stable Ethereum address from a UUID.
 * Contributors don't have real wallets — we generate a deterministic address
 * from their Supabase UUID so the onchain credential has a unique identifier.
 * keccak256(uuid bytes) → last 20 bytes → checksummed address.
 */
function deterministicAddress(uuid: string): string {
  const hash = keccak256(toBytes(uuid));
  return getAddress(`0x${hash.slice(-40)}`);
}

const router: IRouter = Router();

router.post("/users", async (req, res): Promise<void> => {
  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    id,
    display_name,
    account_type,
    bio,
    avatar_url,
    role_title,
    contact_x,
    contact_discord,
    contact_telegram,
    contact_email,
    admin_email,
  } = parsed.data as any;

  // For contributors, generate a deterministic wallet address from their UUID.
  // This gives each contributor a unique, stable onchain identifier without
  // requiring them to connect a real wallet.
  const resolvedId = id ?? crypto.randomUUID();
  const wallet_address =
    account_type === "contributor" ? deterministicAddress(resolvedId) : null;

  const { data, error } = await supabase
    .from("users")
    .insert({
      id: resolvedId,
      display_name,
      account_type,
      bio: bio ?? null,
      avatar_url: avatar_url ?? null,
      role_title: role_title ?? null,
      contact_x: contact_x ?? null,
      contact_discord: contact_discord ?? null,
      contact_telegram: contact_telegram ?? null,
      contact_email: contact_email ?? null,
      admin_email: admin_email ?? null,
      wallet_address,
    })
    .select()
    .single();

  if (error) {
    req.log.error({ error }, "Failed to create user");
    res.status(500).json({ error: "Failed to create user" });
    return;
  }

  res.status(201).json(CreateUserResponse.parse(data));
});

router.get("/users", async (req, res): Promise<void> => {
  let query = supabase.from("users").select("*").order("created_at", { ascending: false });

  const { account_type } = req.query;
  if (account_type === "contributor" || account_type === "project") {
    query = query.eq("account_type", account_type);
  }

  const { data, error } = await query;
  if (error) {
    req.log.error({ error }, "Failed to list users");
    res.status(500).json({ error: "Failed to list users" });
    return;
  }

  res.json(ListUsersResponse.parse(data ?? []));
});

router.get("/users/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    req.log.error({ error }, "Failed to get user");
    res.status(500).json({ error: "Failed to get user" });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(GetUserResponse.parse(data));
});

export default router;
