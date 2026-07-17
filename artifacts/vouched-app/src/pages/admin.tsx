import { useState, useRef } from "react";
import {
  useListProjects, useListContributions, useIssueCredential,
  useListUsers, useCreateProject,
  getListContributionsQueryKey, getListProjectsQueryKey,
  getListUsersQueryKey,
} from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ShieldCheck, ExternalLink, Lock, Upload, X, Loader2,
  Plus, AlertCircle, Inbox, Building2, Globe, Users,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";

// ── helpers ─────────────────────────────────────────────────────────────────

async function uploadFile(file: File, bucket: "avatars" | "logos"): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`/api/upload?bucket=${bucket}`, { method: "POST", body: fd });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as any).error || "Upload failed");
  return ((await res.json()) as any).url as string;
}

function timeAgo(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const projectFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  website_url: z.string().url().optional().or(z.literal("")),
});

// ── Main page ────────────────────────────────────────────────────────────────

export default function Admin() {
  const { user, profile, isLoading: isLoadingAuth } = useAuth();
  const [, setLocation] = useLocation();

  const { data: projects } = useListProjects();
  const activeAdminId = user?.id ?? "";
  const myProjects = projects?.filter((p) => p.owner_id === activeAdminId) ?? [];

  if (isLoadingAuth) {
    return (
      <div className="container mx-auto px-4 py-24 max-w-md text-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-24 max-w-md">
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl text-center">
          <CardHeader>
            <Lock className="mx-auto w-10 h-10 text-muted-foreground/50 mb-2" />
            <CardTitle className="text-2xl">Project Admin Access</CardTitle>
            <CardDescription>You need to be logged in as a project account.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button onClick={() => setLocation("/login")}>Log In</Button>
            <Button variant="outline" className="border-white/10" onClick={() => setLocation("/register")}>Register a Project</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (profile?.account_type === "contributor") {
    return (
      <div className="container mx-auto px-4 py-24 max-w-md">
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl text-center">
          <CardHeader>
            <Lock className="mx-auto w-10 h-10 text-muted-foreground/50 mb-2" />
            <CardTitle className="text-2xl">Project Accounts Only</CardTitle>
            <CardDescription>This dashboard is for project accounts. You're logged in as a contributor.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="border-white/10 w-full" onClick={() => setLocation(`/contributors/${user.id}`)}>
              View My Profile
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl space-y-10">

      {/* ── Page header ── */}
      <div className="flex items-center gap-4">
        <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 shrink-0">
          <ShieldCheck className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Project Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Review contribution claims and manage your projects
          </p>
        </div>
      </div>

      {/* ── Tabs ── */}
      <Tabs defaultValue="review" className="w-full">
        <TabsList className="bg-card/60 border border-white/10 mb-8 h-11">
          <TabsTrigger
            value="review"
            className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary px-6"
          >
            Review Claims
          </TabsTrigger>
          <TabsTrigger value="projects" className="px-6">
            My Projects
          </TabsTrigger>
          <TabsTrigger value="verified" className="px-6 data-[state=active]:bg-primary/20 data-[state=active]:text-primary">
            Verified Contributors
          </TabsTrigger>
        </TabsList>

        {/* ── Review Claims tab ── */}
        <TabsContent value="review">
          {myProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-24 border border-dashed border-white/10 rounded-2xl bg-card/20">
              <div className="p-4 rounded-full bg-primary/5 border border-primary/10 mb-4">
                <Inbox className="h-10 w-10 text-primary/40" />
              </div>
              <h3 className="text-lg font-semibold mb-1">No projects yet</h3>
              <p className="text-muted-foreground text-sm mb-6 max-w-xs">
                Create your first project to start receiving and reviewing work claims.
              </p>
              <Button variant="outline" className="border-white/10 gap-2" onClick={() => {
                (document.querySelector('[data-value="projects"]') as HTMLElement)?.click();
              }}>
                <Plus className="h-4 w-4" /> Create a Project
              </Button>
            </div>
          ) : (
            <div className="space-y-14">
              {myProjects.map((project) => (
                <ProjectReviewSection key={project.id} project={project} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Verified Contributors tab ── */}
        <TabsContent value="verified">
          {myProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-24 border border-dashed border-white/10 rounded-2xl bg-card/20">
              <Users className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground text-sm">No projects yet — create one to start verifying contributors.</p>
            </div>
          ) : (
            <div className="space-y-14">
              {myProjects.map((project) => (
                <VerifiedContributorsSection key={project.id} project={project} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── My Projects tab ── */}
        <TabsContent value="projects">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">

            {/* Project cards */}
            <div className="lg:col-span-2 space-y-4">
              {myProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-20 border border-dashed border-white/10 rounded-2xl bg-card/20">
                  <Building2 className="h-10 w-10 text-muted-foreground/40 mb-3" />
                  <p className="text-muted-foreground text-sm">No projects yet — create your first one.</p>
                </div>
              ) : (
                myProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))
              )}
            </div>

            {/* Create project form */}
            <div className="lg:col-span-1">
              <CreateProjectForm ownerId={activeAdminId} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── VerifiedContributorsSection ──────────────────────────────────────────────

function VerifiedContributorsSection({ project }: { project: any }) {
  const { data: contributions } = useListContributions({ project_id: project.id, status: "issued" });
  const { data: allUsers } = useListUsers();
  const accentColor: string = project.color ?? "#836EF9";

  const verified = (contributions ?? [])
    .map(c => ({ c, user: allUsers?.find(u => u.id === c.contributor_id) }))
    .filter(({ user }) => user != null) as { c: any; user: any }[];

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <div
          className="relative h-8 w-8 rounded-lg flex items-center justify-center overflow-hidden shrink-0 border text-xs font-bold"
          style={{ background: `${accentColor}15`, borderColor: `${accentColor}30`, color: accentColor }}
        >
          {project.logo_url && (
            <img src={project.logo_url} alt={project.name}
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
          )}
          {project.name[0]?.toUpperCase()}
        </div>
        <h3 className="text-xl font-bold">{project.name}</h3>
        <Badge className="bg-green-500/10 text-green-400 border border-green-500/20 text-xs gap-1">
          <ShieldCheck className="h-3 w-3" /> {verified.length} verified
        </Badge>
      </div>

      {verified.length === 0 ? (
        <div className="flex items-center gap-3 text-sm text-muted-foreground bg-card/20 border border-dashed border-white/10 rounded-xl px-5 py-6">
          <Users className="h-5 w-5 text-muted-foreground/40 shrink-0" />
          No contributors verified yet for this project.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {verified.map(({ c, user }) => {
            const initial = user.display_name?.[0]?.toUpperCase() ?? "?";
            const dateVerified = new Date(c.updated_at).toLocaleDateString("en-US", {
              month: "short", day: "numeric", year: "numeric",
            });
            return (
              <Card
                key={c.id}
                className="border-white/10 bg-card/40 hover:bg-card/60 transition-all overflow-hidden"
                style={{ borderLeftColor: `${accentColor}60`, borderLeftWidth: "3px" }}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="relative w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                    {user.avatar_url && (
                      <img src={user.avatar_url} alt={user.display_name}
                        className="absolute inset-0 w-full h-full object-cover"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    )}
                    <span className="text-base font-bold text-primary leading-none">{initial}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-foreground truncate">{user.display_name}</p>
                    {user.role_title && (
                      <p className="text-xs text-muted-foreground truncate">{user.role_title}</p>
                    )}
                    <div className="flex items-center gap-1 mt-1">
                      <ShieldCheck className="w-3 h-3 text-green-500 shrink-0" />
                      <span className="text-xs text-green-500 font-medium">Verified {dateVerified}</span>
                    </div>
                  </div>
                  {c.tx_hash && (
                    <a href={`https://monadexplorer.com/tx/${c.tx_hash}`}
                      target="_blank" rel="noreferrer"
                      className="shrink-0 text-muted-foreground hover:text-primary transition-colors" title="View onchain">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── ProjectReviewSection ─────────────────────────────────────────────────────

function ProjectReviewSection({ project }: { project: any }) {
  const { data: contributions, isLoading } = useListContributions({ project_id: project.id, status: "pending" });
  const { data: users } = useListUsers();
  const issueMutation = useIssueCredential();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const accentColor: string = project.color ?? "#836EF9";

  const getUser = (userId: string) => users?.find((u) => u.id === userId);

  const handleAction = (contributionId: string, approved: boolean) => {
    issueMutation.mutate(
      { id: contributionId, data: { approved } },
      {
        onSuccess: () => {
          toast({
            title: approved ? "Credential Issued ✓" : "Claim Rejected",
            description: approved
              ? "Transaction confirmed on Monad mainnet."
              : "The claim has been removed from the queue.",
          });
          // Invalidate all contribution views so passport cards update everywhere
          queryClient.invalidateQueries({ queryKey: getListContributionsQueryKey({ project_id: project.id, status: "pending" }) });
          queryClient.invalidateQueries({ queryKey: getListContributionsQueryKey({ status: "issued" }) });
          queryClient.invalidateQueries({ queryKey: getListContributionsQueryKey({}) });
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
        },
        onError: (err: any) => {
          const msg = err?.error?.error ?? err?.message ?? "Onchain transaction failed. The claim has been reset to pending — try again.";
          toast({ title: "Action Failed", description: msg, variant: "destructive" });
          // Refresh the pending queue in case status was reverted to pending
          queryClient.invalidateQueries({ queryKey: getListContributionsQueryKey({ project_id: project.id, status: "pending" }) });
        },
      }
    );
  };

  if (isLoading) return null;
  if (!contributions || contributions.length === 0) {
    return (
      <div>
        <ProjectSectionHeader project={project} accentColor={accentColor} count={0} />
        <div className="flex items-center gap-3 text-sm text-muted-foreground bg-card/20 border border-dashed border-white/10 rounded-xl px-5 py-6 mt-4">
          <ShieldCheck className="h-5 w-5 text-green-500/60 shrink-0" />
          All caught up — no pending claims for this project.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ProjectSectionHeader project={project} accentColor={accentColor} count={contributions.length} />

      {contributions.map((contrib) => {
        const contributor = getUser(contrib.contributor_id);
        const initial = contributor?.display_name?.[0]?.toUpperCase() ?? "?";
        const avatarUrl = (contributor as any)?.avatar_url as string | undefined;

        return (
          <Card
            key={contrib.id}
            className="border-white/10 bg-card/40 backdrop-blur-sm overflow-hidden"
            style={{ borderLeftColor: `${accentColor}60`, borderLeftWidth: "3px" }}
          >
            <CardContent className="p-5">
              <div className="flex gap-4">
                {/* Contributor avatar */}
                <div className="relative w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden shrink-0 mt-0.5">
                  {avatarUrl && (
                    <img
                      src={avatarUrl}
                      alt={contributor?.display_name}
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                    />
                  )}
                  <span className="text-sm font-bold text-primary leading-none">{initial}</span>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="font-semibold text-sm text-foreground">
                      {contributor?.display_name ?? "Unknown Contributor"}
                    </span>
                    <span className="text-xs text-muted-foreground">is requesting a credential</span>
                    <span className="text-xs text-muted-foreground/60 ml-auto font-mono shrink-0">
                      {timeAgo(contrib.created_at)}
                    </span>
                  </div>

                  <blockquote className="text-sm text-foreground/80 bg-background/40 border border-white/5 rounded-lg px-3 py-2.5 mb-3 leading-relaxed italic">
                    "{contrib.description}"
                  </blockquote>

                  <div className="flex items-center gap-3 flex-wrap">
                    <a
                      href={contrib.evidence_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View Evidence
                    </a>
                    <div className="flex-1" />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAction(contrib.id, false)}
                      disabled={issueMutation.isPending}
                      className="h-8 px-4 border-destructive/30 text-destructive hover:bg-destructive/10 text-xs"
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleAction(contrib.id, true)}
                      disabled={issueMutation.isPending}
                      className="h-8 px-4 text-xs gap-1.5 font-semibold"
                      style={{ background: "#836EF9", color: "#fff", border: "none" }}
                    >
                      {issueMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {issueMutation.isPending ? "Issuing…" : "Approve"}
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function ProjectSectionHeader({
  project, accentColor, count,
}: { project: any; accentColor: string; count: number }) {
  return (
    <div className="flex items-center gap-3">
      {/* Mini logo */}
      <div
        className="relative h-8 w-8 rounded-lg flex items-center justify-center overflow-hidden shrink-0 border text-xs font-bold"
        style={{ background: `${accentColor}15`, borderColor: `${accentColor}30`, color: accentColor }}
      >
        {project.logo_url && (
          <img
            src={project.logo_url}
            alt={project.name}
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        )}
        {project.name[0]?.toUpperCase()}
      </div>
      <h3 className="text-xl font-bold">{project.name}</h3>
      {count > 0 && (
        <Badge className="bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 text-xs gap-1">
          <AlertCircle className="h-3 w-3" /> {count} pending
        </Badge>
      )}
    </div>
  );
}

// ── ProjectCard ──────────────────────────────────────────────────────────────

function ProjectCard({ project }: { project: any }) {
  const accentColor: string = project.color ?? "#836EF9";
  return (
    <Card
      className="border-white/10 bg-card/40 hover:bg-card/60 transition-all overflow-hidden"
      style={{ borderColor: `${accentColor}25` }}
    >
      <div className="h-1 w-full" style={{ background: accentColor }} />
      <CardHeader className="flex flex-row items-center gap-4 pb-3 pt-4">
        {/* Logo */}
        <div
          className="relative h-12 w-12 rounded-xl flex items-center justify-center overflow-hidden shrink-0 border text-sm font-bold"
          style={{ background: `${accentColor}15`, borderColor: `${accentColor}30`, color: accentColor }}
        >
          {project.logo_url && (
            <img
              src={project.logo_url}
              alt={project.name}
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          )}
          {project.name[0]?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <CardTitle className="text-base truncate">{project.name}</CardTitle>
          {project.description && (
            <CardDescription className="text-xs mt-0.5 line-clamp-1">{project.description}</CardDescription>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-0 pb-4">
        {project.website_url && (
          <a
            href={project.website_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary mb-3 transition-colors"
          >
            <Globe className="h-3 w-3" />
            <span className="truncate max-w-[200px]">{project.website_url.replace(/^https?:\/\//, "")}</span>
          </a>
        )}
        <div className="flex items-center gap-3 pt-2 border-t border-white/5">
          <Link
            href={`/projects/${project.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            View public page <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

// ── CreateProjectForm ────────────────────────────────────────────────────────

function CreateProjectForm({ ownerId }: { ownerId: string }) {
  const createProject = useCreateProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof projectFormSchema>>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: { name: "", description: "", website_url: "" },
  });

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      setLogoUrl(await uploadFile(file, "logos"));
    } catch {
      toast({ title: "Upload failed", description: "Could not upload logo.", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  const onSubmit = (values: z.infer<typeof projectFormSchema>) => {
    createProject.mutate(
      { data: { ...values, owner_id: ownerId, ...(logoUrl ? { logo_url: logoUrl } : {}) } as any },
      {
        onSuccess: () => {
          toast({ title: "Project Created", description: "Your project is now live." });
          form.reset();
          setLogoUrl(null);
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        },
        onError: () => {
          toast({ title: "Failed to create project", variant: "destructive" });
        },
      }
    );
  };

  return (
    <Card className="border-white/10 bg-card/60 backdrop-blur-sm sticky top-24">
      <CardHeader className="pb-4">
        <CardTitle className="text-base flex items-center gap-2">
          <Plus className="w-4 h-4 text-primary" /> New Project
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Project Name</FormLabel>
                  <FormControl>
                    <Input className="bg-background/50 h-9" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="website_url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Website <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                  <FormControl>
                    <Input className="bg-background/50 h-9" placeholder="https://" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Description</FormLabel>
                  <FormControl>
                    <Textarea className="bg-background/50 min-h-[80px] text-sm" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Logo upload */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium">Logo <span className="text-muted-foreground font-normal">(optional)</span></p>
              <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
              {logoUrl ? (
                <div className="flex items-center gap-3 p-2.5 rounded-lg border border-primary/30 bg-primary/5">
                  <img src={logoUrl} alt="Logo" className="h-9 w-9 rounded-md object-cover border border-white/10" />
                  <span className="text-xs text-muted-foreground flex-1 truncate">Logo uploaded</span>
                  <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive" onClick={() => setLogoUrl(null)}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <Button type="button" variant="outline" size="sm" className="w-full h-9 border-dashed border-white/15 gap-2 text-xs"
                  onClick={() => logoInputRef.current?.click()} disabled={uploadingLogo}>
                  {uploadingLogo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploadingLogo ? "Uploading…" : "Upload Logo"}
                </Button>
              )}
            </div>

            <Button type="submit" className="w-full h-9 text-sm gap-2" disabled={createProject.isPending || uploadingLogo}>
              {createProject.isPending ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Creating…</> : "Create Project"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
