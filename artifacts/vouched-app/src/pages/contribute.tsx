import { useCreateContribution, useListProjects } from "@workspace/api-client-react";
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
import { Hexagon } from "lucide-react";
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

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      project_id: "",
      description: "",
      evidence_url: "",
    },
  });

  // Show auth gate while session is resolving or if user is not logged in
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

  function onSubmit(values: z.infer<typeof formSchema>) {
    createContribution.mutate(
      { data: { ...values, contributor_id: user!.id } },
      {
        onSuccess: () => {
          toast({
            title: "Work Submitted",
            description: "Your claim has been sent to the project for review.",
          });
          form.reset();
        },
        onError: (err) => {
          toast({
            title: "Submission Failed",
            description: (err as any)?.error?.error || "Could not submit contribution.",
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
                          <SelectValue placeholder={isLoadingProjects ? "Loading projects..." : "Select the project..."} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects?.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            {project.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                      Any public link works — GitHub PR/commit, Figma, Google Doc, X/Twitter post or Space, deployed site, Notion page, Loom recording, or a screenshot hosted on Imgur, Google Drive, etc.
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
                        placeholder="What did you build? Be specific..."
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

              <Button type="submit" className="w-full h-12 text-lg" disabled={createContribution.isPending}>
                {createContribution.isPending ? "Submitting Claim..." : "Submit for Verification"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
