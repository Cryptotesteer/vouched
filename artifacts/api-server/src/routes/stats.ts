import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase.js";

const router: IRouter = Router();

router.get("/stats", async (_req, res): Promise<void> => {
  const [usersRes, projectsRes, contributionsRes, issuedRes] = await Promise.all([
    supabase.from("users").select("*", { count: "exact", head: true }).eq("account_type", "contributor"),
    supabase.from("projects").select("*", { count: "exact", head: true }),
    supabase.from("contributions").select("*", { count: "exact", head: true }),
    supabase.from("contributions").select("*", { count: "exact", head: true }).eq("status", "issued"),
  ]);

  res.json({
    total_credentials: issuedRes.count ?? 0,
    total_contributors: usersRes.count ?? 0,
    total_projects: projectsRes.count ?? 0,
    total_contributions: contributionsRes.count ?? 0,
  });
});

export default router;
