import { useState, useRef } from "react";
import { useListProjects, useListContributions, useIssueCredential, useListUsers, useCreateProject } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, ExternalLink, ShieldAlert, Lock, Upload, X, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { getListContributionsQueryKey, getListProjectsQueryKey } from "@workspace/api-client-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";

async function uploadFile(file: File, bucket: "avatars" | "logos"): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`/api/upload?bucket=${bucket}`, { method: "POST", body: fd });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any).error || "Upload failed");
  }
  const { url } = await res.json();
  return url as string;
}

const projectFormSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(10),
  website_url: z.string().url().optional().or(z.literal("")),
});

export default function Admin() {
  const { user, profile, isLoading: isLoadingAuth } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const activeAdminId = user?.id ?? "";

  // The auth guard above ensures activeAdminId is set before this renders
  const { data: projects } = useListProjects();
  const myProjects = projects?.filter(p => p.owner_id === activeAdminId) || [];

  // Show loading state while session resolves
  if (isLoadingAuth) {
    return (
      <div className="container mx-auto px-4 py-24 max-w-md text-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  // Not logged in at all
  if (!user) {
    return (
      <div className="container mx-auto px-4 py-24 max-w-md">
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl text-center">
          <CardHeader>
            <Lock className="mx-auto w-10 h-10 text-muted-foreground/50 mb-2" />
            <CardTitle className="text-2xl">Project Admin Access</CardTitle>
            <CardDescription>You need to be logged in as a project account to access this dashboard.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button onClick={() => setLocation("/login")}>Log In</Button>
            <Button variant="outline" className="border-white/10" onClick={() => setLocation("/register")}>Register a Project</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Logged in as contributor — wrong account type
  if (profile?.account_type === "contributor") {
    return (
      <div className="container mx-auto px-4 py-24 max-w-md">
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl text-center">
          <CardHeader>
            <Lock className="mx-auto w-10 h-10 text-muted-foreground/50 mb-2" />
            <CardTitle className="text-2xl">Project Accounts Only</CardTitle>
            <CardDescription>This dashboard is for project accounts. Your current account is a contributor profile.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="border-white/10 w-full" onClick={() => setLocation("/")}>Back to Home</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-muted-foreground mt-2">Manage your projects and review claims.</p>
        </div>
      </div>

      <Tabs defaultValue="review" className="w-full">
        <TabsList className="bg-card border border-white/5 mb-8">
          <TabsTrigger value="review" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary">
            Review Claims
          </TabsTrigger>
          <TabsTrigger value="projects">
            My Projects
          </TabsTrigger>
        </TabsList>

        <TabsContent value="review">
          {myProjects.length === 0 ? (
            <div className="text-center py-24 border border-dashed border-white/10 rounded-xl bg-card/20">
              <ShieldAlert className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium">No projects found</h3>
              <p className="text-muted-foreground mt-2 mb-6">You need to create a project before you can receive claims.</p>
            </div>
          ) : (
            <div className="space-y-12">
              {myProjects.map(project => (
                <ProjectReviewSection key={project.id} project={project} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="projects">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              <h2 className="text-xl font-bold mb-4">Active Projects</h2>
              {myProjects.length === 0 ? (
                <p className="text-muted-foreground">You don't own any projects yet.</p>
              ) : (
                myProjects.map(project => (
                  <Card key={project.id} className="border-white/10 bg-card/40">
                    <CardHeader>
                      <CardTitle>{project.name}</CardTitle>
                      {project.website_url && <CardDescription>{project.website_url}</CardDescription>}
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">{project.description}</p>
                      <div className="mt-4 pt-4 border-t border-white/5">
                        <Link href={`/projects/${project.id}`} className="text-sm text-primary hover:underline">
                          View public page →
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
            
            <div className="lg:col-span-1">
              <CreateProjectForm ownerId={activeAdminId} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Sub-component for rendering the review queue for a specific project
function ProjectReviewSection({ project }: { project: any }) {
  const { data: contributions } = useListContributions({ project_id: project.id, status: "pending" });
  const { data: users } = useListUsers();
  const issueMutation = useIssueCredential();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const getUserName = (userId: string) => users?.find(u => u.id === userId)?.display_name || "Unknown User";

  const handleAction = (contributionId: string, approved: boolean) => {
    issueMutation.mutate({ id: contributionId, data: { approved } }, {
      onSuccess: () => {
        toast({
          title: approved ? "Credential Issued" : "Claim Rejected",
          description: approved ? "Transaction submitted." : "Claim removed from queue.",
        });
        queryClient.invalidateQueries({ queryKey: getListContributionsQueryKey({ project_id: project.id, status: "pending" }) });
      }
    });
  };

  if (!contributions || contributions.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 border-b border-white/10 pb-2">
        <h3 className="text-xl font-bold">{project.name}</h3>
        <Badge variant="secondary" className="bg-primary/10 text-primary">{contributions.length} Pending</Badge>
      </div>

      <div className="grid gap-4">
        {contributions.map(contrib => (
          <Card key={contrib.id} className="border-white/10 bg-card/40">
            <CardContent className="p-6">
              <div className="grid md:grid-cols-[1fr_200px] gap-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{getUserName(contrib.contributor_id)}</span>
                    <span>claims:</span>
                  </div>
                  <div className="bg-background/50 p-4 rounded-md text-sm border border-white/5 font-medium">
                    {contrib.description}
                  </div>
                  <a href={contrib.evidence_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                    <ExternalLink className="w-4 h-4" /> View Evidence
                  </a>
                </div>
                <div className="flex flex-col justify-center gap-2 border-l border-white/5 pl-6">
                  <Button 
                    onClick={() => handleAction(contrib.id, true)}
                    disabled={issueMutation.isPending}
                    className="w-full bg-primary/20 text-primary border border-primary/50 hover:bg-primary hover:text-primary-foreground"
                  >
                    Approve & Issue
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => handleAction(contrib.id, false)}
                    disabled={issueMutation.isPending}
                    className="w-full border-destructive/50 text-destructive hover:bg-destructive/10"
                  >
                    Reject
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// Sub-component for creating a new project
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
      const url = await uploadFile(file, "logos");
      setLogoUrl(url);
    } catch {
      toast({ title: "Upload failed", description: "Could not upload logo. Please try again.", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  const onSubmit = (values: z.infer<typeof projectFormSchema>) => {
    createProject.mutate({ 
      data: { 
        ...values, 
        owner_id: ownerId,
        ...(logoUrl ? { logo_url: logoUrl } : {}),
      } 
    }, {
      onSuccess: () => {
        toast({ title: "Project Created", description: "Your project is now live." });
        form.reset();
        setLogoUrl(null);
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      }
    });
  };

  return (
    <Card className="border-white/10 bg-card/60 backdrop-blur-sm sticky top-24">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Plus className="w-5 h-5 text-primary" /> New Project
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
                  <FormLabel>Project Name</FormLabel>
                  <FormControl>
                    <Input className="bg-background/50" {...field} />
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
                  <FormLabel>Website (Optional)</FormLabel>
                  <FormControl>
                    <Input className="bg-background/50" placeholder="https://" {...field} />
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
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea className="bg-background/50 min-h-[100px]" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Logo upload */}
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Project Logo <span className="text-muted-foreground text-xs font-normal">(optional)</span></p>
              <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
              {logoUrl ? (
                <div className="flex items-center gap-3 p-3 rounded-lg border border-primary/30 bg-primary/5">
                  <img src={logoUrl} alt="Logo preview" className="h-10 w-10 rounded-md object-cover border border-white/10" />
                  <span className="text-xs text-muted-foreground flex-1 truncate">Logo uploaded</span>
                  <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive" onClick={() => setLogoUrl(null)}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full border-dashed border-white/15 bg-white/[0.02] hover:border-white/30 gap-2"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploadingLogo}
                >
                  {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploadingLogo ? "Uploading…" : "Upload Logo"}
                </Button>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={createProject.isPending || uploadingLogo}>
              {createProject.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Creating…</> : "Create Project"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
