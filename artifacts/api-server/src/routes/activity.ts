import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase.js";

const router: IRouter = Router();

router.get("/activity", async (_req, res): Promise<void> => {
  // Fetch raw data in parallel
  const [contributorsRes, projectsRes, contribsRes] = await Promise.all([
    supabase
      .from("users")
      .select("id, display_name, created_at")
      .eq("account_type", "contributor")
      .order("created_at", { ascending: false })
      .limit(6),

    supabase
      .from("projects")
      .select("id, name, created_at")
      .order("created_at", { ascending: false })
      .limit(6),

    supabase
      .from("contributions")
      .select("id, contributor_id, project_id, status, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  // Batch-resolve contributor and project names for contribution events
  const contribs = contribsRes.data ?? [];
  const cUserIds = [...new Set(contribs.map((c) => c.contributor_id))];
  const cProjIds = [...new Set(contribs.map((c) => c.project_id))];

  const [refUsersRes, refProjsRes] = await Promise.all([
    cUserIds.length
      ? supabase.from("users").select("id, display_name").in("id", cUserIds)
      : Promise.resolve({ data: [] }),
    cProjIds.length
      ? supabase.from("projects").select("id, name").in("id", cProjIds)
      : Promise.resolve({ data: [] }),
  ]);

  const refUsers: Record<string, string> = {};
  for (const u of refUsersRes.data ?? []) refUsers[u.id] = u.display_name;

  const refProjects: Record<string, string> = {};
  for (const p of refProjsRes.data ?? []) refProjects[p.id] = p.name;

  const events: { type: string; label: string; timestamp: string }[] = [];

  // Contributor joined
  for (const row of contributorsRes.data ?? []) {
    events.push({
      type: "contributor_registered",
      label: `${row.display_name} just joined Vouched`,
      timestamp: row.created_at,
    });
  }

  // Project launched
  for (const row of projectsRes.data ?? []) {
    events.push({
      type: "project_onboarded",
      label: `${row.name} just launched on Vouched`,
      timestamp: row.created_at,
    });
  }

  // Contribution events — natural sentence copy
  for (const c of contribs) {
    const contributor = refUsers[c.contributor_id] ?? "Someone";
    const project = refProjects[c.project_id] ?? "a project";

    if (c.status === "pending") {
      events.push({
        type: "contribution_submitted",
        label: `${contributor} is awaiting review for ${project}`,
        timestamp: c.created_at,
      });
    } else if (c.status === "issued") {
      events.push({
        type: "credential_approved",
        label: `${project} just approved ${contributor}`,
        timestamp: c.updated_at ?? c.created_at,
      });
    }
  }

  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  res.json(events.slice(0, 8));
});

export default router;
