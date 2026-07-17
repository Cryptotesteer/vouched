import { useState } from "react";
import { useCreateContribution, useListProjects, useListContributions } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Hexagon, CheckCircle, Clock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";

const formSchema = z.object({
  project_id: z.string().min(1, "Please select a project"),
  description: z.string().min(10, "Describe your work in more detail (min 10 chars)"),
  evidence_url: z.string().url("Must be a valid URL linking to the work"),
});

export default function Contribute() {
  const { toast } = useToast();
  const { user, isLoading: isLoadingAuth } = useAuth();
  const [, setLocation] = useLocation();
  const createContribution = useCreateContribution();
  const { data: projects, isLoading: isLoadingProjects } = useListProjects();
  const [submittedProject, setSubmittedProject] = useState<string | null>(null);

  // Fetch this contributor's existing contributions to show 24h cooldown per project.
  // Pass contributor_id as empty string when user is null (pre-auth-gate); the API
  // returns an empty array for unknown IDs, so no harm done.
  const { data: myContributions } = useListContributions({ contributor_id: user?.id ?? "" });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { project_id: "", description: "", evidence_url: "" },
  });

  // ── Auth gates ──────────────────────────────────────────────────────────────
  if (isLoadingAuth) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-md text-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-md">
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl text-center">
          <CardHeader className="space-y-3">
            <Hexagon className="h-10 w-10 text-primary fill-primary/20 mx-auto" />
            <CardTitle className="text-2xl">Sign in to submit work</CardTitle>
            <CardDescription>
              You need a contributor account to claim work and receive onchain credentials.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button className="w-full" onClick={() => setLocation("/login")}>
              Sign In
            </Button>
            <Button variant="outline" className="w-full border-white/10" onClick={() => setLocation("/register")}>
              Create Contributor Account
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Success state ───────────────────────────────────────────────────────────
  if (submittedProject) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg">
        <Card className="border-primary/20 bg-card/40 backdrop-blur-xl relative overflow-hidden text-center">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none" />
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/40 via-primary to-primary/40" />
          <CardHeader className="space-y-4 relative pt-10">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
              <ShieldCheck className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-2xl">Submitted — awaiting review</CardTitle>
            <CardDescription className="text-base leading-relaxed">
              Your work claim for <span className="text-foreground font-medium">{submittedProject}</span> has been sent for review.
              The project team will verify your contribution and issue an onchain credential if approved.
            </CardDescription>
          </CardHeader>
          <CardContent className="relative space-y-3 pb-8">
            <div className="flex items-center gap-2 justify-center text-xs text-muted-foreground bg-card/60 border border-white/5 rounded-lg py-3 px-4 mb-2">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>You can resubmit to this project after 24 hours</span>
            </div>
            <Button className="w-full" onClick={() => setLocation(`/contributors/${user.id}`)}>
              View My Profile
            </Button>
            <Button
              variant="outline"
              className="w-full border-white/10"
              onClick={() => { setSubmittedProject(null); form.reset(); }}
            >
              Submit Another Claim
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Check per-project cooldown for UI feedback ──────────────────────────────
  function getCooldownInfo(projectId: string): { blocked: boolean; hoursLeft: number } {
    if (!myContributions || !projectId) return { blocked: false, hoursLeft: 0 };
    const cutoff = Date.now() - 24 * 3600 * 1000;
    const recent = myContributions.find(
      (c) =>
        c.project_id === projectId &&
        ["pending", "issued"].includes(c.status) &&
        new Date(c.created_at).getTime() > cutoff
    );
    if (!recent) return { blocked: false, hoursLeft: 0 };
    const hoursLeft = Math.ceil(24 - (Date.now() - new Date(recent.created_at).getTime()) / 3_600_000);
    return { blocked: true, hoursLeft };
  }

  const selectedProjectId = form.watch("project_id");
  const { blocked: isCoolingDown, hoursLeft } = getCooldownInfo(selectedProjectId);
  const selectedProjectName = projects?.find((p) => p.id === selectedProjectId)?.name;

  function onSubmit(values: z.infer<typeof formSchema>) {
    const projectName = projects?.find((p) => p.id === values.project_id)?.name ?? "the project";
    createContribution.mutate(
      { data: { ...values, contributor_id: user!.id } },
      {
        onSuccess: () => {
          setSubmittedProject(projectName);
        },
        onError: (err) => {
          const msg = (err as any)?.error?.error ?? (err as any)?.message ?? "Could not submit contribution.";
          toast({
            title: "Submission Failed",
            description: msg,
            variant: "destructive",
          });
        },
      }
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <Card className="border-white/10 bg-card/40 backdrop-blur-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[80px] pointer-events-none" />
        <CardHeader className="space-y-2 pb-8 border-b border-white/5">
          <div className="flex items-center gap-3">
            <Hexagon className="h-8 w-8 text-primary" />
            <CardTitle className="text-3xl font-bold tracking-tight">Submit Work</CardTitle>
          </div>
          <CardDescription className="text-base text-muted-foreground">
            Claim a contribution to a project. Once approved, you'll receive an onchain credential.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-8">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

              <FormField
                control={form.control}
                name="project_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Target Project</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-background/50">
                          <SelectValue placeholder={isLoadingProjects ? "Loading projects…" : "Select the project…"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects?.map((project) => {
                          const { blocked, hoursLeft: hl } = getCooldownInfo(project.id);
                          return (
                            <SelectItem key={project.id} value={project.id} disabled={blocked}>
                              <span className={blocked ? "text-muted-foreground" : ""}>
                                {project.name}
                                {blocked && ` (retry in ${hl}h)`}
                              </span>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    {/* Show cooldown warning inline if a blocked project is selected */}
                    {isCoolingDown && selectedProjectName && (
                      <div className="flex items-center gap-2 text-xs text-yellow-500 bg-yellow-500/5 border border-yellow-500/20 rounded-md px-3 py-2 mt-1">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        You already submitted to {selectedProjectName}. Try again in {hoursLeft}h.
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="evidence_url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Evidence URL</FormLabel>
                    <FormControl>
                      <Input placeholder="https://github.com/pull/123" className="bg-background/50 font-mono" {...field} />
                    </FormControl>
                    <FormDescription>
                      Any public link — GitHub PR/commit, Figma, Google Doc, X post, Loom, Notion page, etc.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description of Work</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="What did you build? Be specific…"
                        className="bg-background/50 min-h-[120px]"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      This text will be permanently hashed onto Monad.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                className="w-full h-12 text-lg"
                disabled={createContribution.isPending || isCoolingDown}
              >
                {createContribution.isPending ? "Submitting…" : "Submit for Verification"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
