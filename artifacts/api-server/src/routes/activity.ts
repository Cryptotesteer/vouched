import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase.js";

const router: IRouter = Router();

router.get("/activity", async (_req, res): Promise<void> => {
  const [contributorsRes, projectsRes, submissionsRes, issuedRes] = await Promise.all([
    supabase.from("users").select("display_name, created_at").eq("account_type", "contributor").order("created_at", { ascending: false }).limit(6),
    supabase.from("projects").select("name, created_at").order("created_at", { ascending: false }).limit(6),
    supabase.from("contributions").select("description, created_at").neq("status", "issued").order("created_at", { ascending: false }).limit(6),
    supabase.from("contributions").select("description, updated_at").eq("status", "issued").order("updated_at", { ascending: false }).limit(6),
  ]);

  const events: { type: string; label: string; timestamp: string }[] = [];

  for (const row of contributorsRes.data ?? []) {
    events.push({ type: "contributor_registered", label: `${row.display_name} joined as a contributor`, timestamp: row.created_at });
  }
  for (const row of projectsRes.data ?? []) {
    events.push({ type: "project_onboarded", label: `${row.name} joined Vouched`, timestamp: row.created_at });
  }
  for (const row of submissionsRes.data ?? []) {
    const short = row.description?.slice(0, 60) ?? "work";
    events.push({ type: "contribution_submitted", label: `New contribution submitted: "${short}${row.description?.length > 60 ? "…" : ""}"`, timestamp: row.created_at });
  }
  for (const row of issuedRes.data ?? []) {
    const short = row.description?.slice(0, 60) ?? "work";
    events.push({ type: "credential_approved", label: `Credential issued for: "${short}${row.description?.length > 60 ? "…" : ""}"`, timestamp: row.updated_at });
  }

  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  res.json(events.slice(0, 6));
});

export default router;
