import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase.js";
import { CreateProjectBody, CreateProjectResponse, GetProjectResponse, ListProjectsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/projects", async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, description, owner_id, website_url, logo_url, admin_email, x_handle, color } = parsed.data as any;

  // Verify owner exists and is a project account
  const { data: owner } = await supabase
    .from("users")
    .select("id, account_type")
    .eq("id", owner_id)
    .maybeSingle();

  if (!owner) {
    res.status(400).json({ error: "Owner not found" });
    return;
  }
  if (owner.account_type !== "project") {
    res.status(400).json({ error: "Owner must have account_type 'project'" });
    return;
  }

  const { data, error } = await supabase
    .from("projects")
    .insert({
      name,
      description,
      owner_id,
      website_url: website_url ?? null,
      logo_url: logo_url ?? null,
      admin_email: admin_email ?? null,
      x_handle: x_handle ?? null,
      color: color ?? null,
    })
    .select()
    .single();

  if (error) {
    req.log.error({ error }, "Failed to create project");
    res.status(500).json({ error: "Failed to create project" });
    return;
  }

  res.status(201).json(CreateProjectResponse.parse(data));
});

router.get("/projects", async (_req, res): Promise<void> => {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    res.status(500).json({ error: "Failed to list projects" });
    return;
  }

  res.json(ListProjectsResponse.parse(data ?? []));
});

router.get("/projects/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: "Failed to get project" });
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(GetProjectResponse.parse(data));
});

export default router;
