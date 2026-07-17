import { Router, type IRouter } from "express";
import { getOnchainCredential } from "../lib/chain.js";

const router: IRouter = Router();

router.get("/credentials/:credential_id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.credential_id)
    ? req.params.credential_id[0]
    : req.params.credential_id;

  const credentialId = parseInt(raw, 10);
  if (isNaN(credentialId) || credentialId <= 0) {
    res.status(400).json({ error: "Invalid credential ID" });
    return;
  }

  try {
    const cred = await getOnchainCredential(BigInt(credentialId));
    res.json({
      id: Number(cred.id),
      contributor: cred.contributor,
      project: cred.project,
      description: cred.description,
      evidence_hash: cred.evidenceHash,
      issued_at: Number(cred.issuedAt),
    });
  } catch {
    res.status(404).json({ error: "Credential not found onchain" });
  }
});

export default router;
