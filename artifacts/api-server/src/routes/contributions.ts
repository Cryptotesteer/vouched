import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase.js";
import { issueCredentialOnchain, hashEvidence, deriveWalletAddress } from "../lib/chain.js";
import {
  CreateContributionBody,
  IssueCredentialBody,
  CreateContributionResponse,
  GetContributionResponse,
  IssueCredentialResponse,
  ListContributionsResponse,
} from "@workspace/api-zod";
import type { Address } from "viem";

const router: IRouter = Router();

router.post("/contributions", async (req, res): Promise<void> => {
  const parsed = CreateContributionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { contributor_id, project_id, description, evidence_url } = parsed.data;

  // Verify contributor exists
  const { data: contributor } = await supabase
    .from("users")
    .select("id, account_type")
    .eq("id", contributor_id)
    .maybeSingle();

  if (!contributor) {
    res.status(400).json({ error: "Contributor not found" });
    return;
  }
  if (contributor.account_type !== "contributor") {
    res.status(400).json({ error: "User must have account_type 'contributor'" });
    return;
  }

  // Verify project exists
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", project_id)
    .maybeSingle();

  if (!project) {
    res.status(400).json({ error: "Project not found" });
    return;
  }

  // Block resubmission to the same project within 24 hours
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: recentSub } = await supabase
    .from("contributions")
    .select("id, created_at")
    .eq("contributor_id", contributor_id)
    .eq("project_id", project_id)
    .in("status", ["pending", "issued"])
    .gte("created_at", twentyFourHoursAgo)
    .maybeSingle();

  if (recentSub) {
    const submittedAt = new Date(recentSub.created_at).getTime();
    const hoursAgo = Math.floor((Date.now() - submittedAt) / 3_600_000);
    const hoursUntil = Math.ceil(24 - (Date.now() - submittedAt) / 3_600_000);
    res.status(409).json({
      error: `You already submitted to this project ${hoursAgo}h ago. Try again in ${hoursUntil}h.`,
    });
    return;
  }

  // Compute evidence hash at submission time
  const evidence_hash = hashEvidence(evidence_url);

  const { data, error } = await supabase
    .from("contributions")
    .insert({
      contributor_id,
      project_id,
      description,
      evidence_url,
      evidence_hash,
      status: "pending",
    })
    .select()
    .single();

  if (error) {
    req.log.error({ error }, "Failed to create contribution");
    res.status(500).json({ error: "Failed to create contribution" });
    return;
  }

  res.status(201).json(CreateContributionResponse.parse(data));
});

router.get("/contributions", async (req, res): Promise<void> => {
  let query = supabase.from("contributions").select("*").order("created_at", { ascending: false });

  const { contributor_id, project_id, status } = req.query;
  // Guard against empty strings — Supabase rejects "" as an invalid UUID
  if (typeof contributor_id === "string" && contributor_id.length > 0) query = query.eq("contributor_id", contributor_id);
  if (typeof project_id === "string" && project_id.length > 0) query = query.eq("project_id", project_id);
  if (typeof status === "string" && status.length > 0) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) {
    res.status(500).json({ error: "Failed to list contributions" });
    return;
  }

  res.json(ListContributionsResponse.parse(data ?? []));
});

router.get("/contributions/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const { data, error } = await supabase
    .from("contributions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to get contribution" });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Contribution not found" });
    return;
  }

  res.json(GetContributionResponse.parse(data));
});

/**
 * POST /contributions/:id/issue
 * Approve a contribution and issue the credential onchain via the backend wallet.
 * If approved: false, the contribution is marked rejected.
 */
router.post("/contributions/:id/issue", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const parsed = IssueCredentialBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { approved } = parsed.data;

  // Fetch the contribution
  const { data: contribution } = await supabase
    .from("contributions")
    .select("*, users!contributor_id(wallet_address), projects!project_id(name)")
    .eq("id", id)
    .maybeSingle();

  if (!contribution) {
    res.status(404).json({ error: "Contribution not found" });
    return;
  }

  if (contribution.status !== "pending" && contribution.status !== "approved") {
    res.status(400).json({ error: `Contribution is already ${contribution.status}` });
    return;
  }

  if (!approved) {
    const { data: updated, error: updateError } = await supabase
      .from("contributions")
      .update({ status: "rejected", updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (updateError) {
      req.log.error({ updateError }, "Failed to reject contribution");
      res.status(500).json({ error: "Failed to reject contribution" });
      return;
    }

    res.json(GetContributionResponse.parse(updated));
    return;
  }

  // Mark as approved first
  await supabase
    .from("contributions")
    .update({ status: "approved", updated_at: new Date().toISOString() })
    .eq("id", id);

  // Issue onchain
  // wallet_address may be null for users registered before the column was added —
  // derive it deterministically from their UUID as a guaranteed fallback.
  const walletFromDb = (contribution.users as { wallet_address: string | null } | null)?.wallet_address;
  const contributorWallet: string = walletFromDb || deriveWalletAddress(contribution.contributor_id);
  const projectName = (contribution.projects as { name: string } | null)?.name;

  if (!projectName) {
    res.status(400).json({ error: "Project name not found" });
    return;
  }

  req.log.info({ contributionId: id }, "Issuing credential onchain...");

  let txHash: string;
  let credentialId: bigint;

  try {
    const result = await issueCredentialOnchain({
      contributorAddress: contributorWallet as Address,
      project: projectName,
      description: contribution.description,
      evidenceUrl: contribution.evidence_url,
    });
    txHash = result.txHash;
    credentialId = result.credentialId;
  } catch (err) {
    req.log.error({ err }, "Onchain credential issuance failed");
    // Revert status back to pending so the admin can retry via the dashboard
    await supabase
      .from("contributions")
      .update({ status: "pending", updated_at: new Date().toISOString() })
      .eq("id", id);
    res.status(500).json({ error: "Onchain transaction failed — the claim has been reset to pending. Please try again." });
    return;
  }

  // Update contribution with tx hash and onchain credential ID
  const { data: updated, error: finalError } = await supabase
    .from("contributions")
    .update({
      status: "issued",
      tx_hash: txHash,
      credential_id_onchain: Number(credentialId),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (finalError) {
    req.log.error({ finalError }, "Failed to persist credential issuance");
    res.status(500).json({ error: "Credential issued onchain but failed to save record" });
    return;
  }

  req.log.info({ txHash, credentialId: credentialId.toString() }, "Credential issued successfully");
  res.json(IssueCredentialResponse.parse(updated));
});

export default router;
