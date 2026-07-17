import { useState, useRef } from "react";
import { useCreateUser, useCreateProject } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import {
  Shield, LayoutGrid, Upload, X, Loader2, Twitter, MessageCircle, Send, Mail,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

// ── Schemas ──────────────────────────────────────────────────────────────────

const contributorSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "At least 8 characters"),
  display_name: z.string().min(2, "At least 2 characters").max(50),
  role_title: z.string().min(2, "At least 2 characters").max(80),
  bio: z.string().max(300).optional(),
  contact_x: z.string().max(50).optional(),
  contact_discord: z.string().max(50).optional(),
  contact_telegram: z.string().max(50).optional(),
  contact_email: z.string().email("Invalid email").optional().or(z.literal("")),
});

const projectSchema = z.object({
  admin_email: z.string().email("Valid email required"),
  password: z.string().min(8, "At least 8 characters"),
  project_name: z.string().min(2, "At least 2 characters").max(80),
  description: z.string().min(10, "At least 10 characters").max(400),
  website_url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  x_handle: z.string().max(50).optional(),
});

type ContributorValues = z.infer<typeof contributorSchema>;
type ProjectValues = z.infer<typeof projectSchema>;

// ── Upload helper ────────────────────────────────────────────────────────────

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

// ── Image upload widget ──────────────────────────────────────────────────────

function ImageUpload({
  label, hint, bucket, value, onChange,
}: {
  label: string;
  hint: string;
  bucket: "avatars" | "logos";
  value: string | null;
  onChange: (url: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const url = await uploadFile(file, bucket);
      onChange(url);
    } catch {
      toast({ title: "Upload failed", description: "Could not upload image. Please try again.", variant: "destructive" });
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium leading-none">{label} <span className="text-muted-foreground text-xs font-normal">(optional)</span></p>
      <div
        onClick={() => !loading && inputRef.current?.click()}
        className={`relative flex items-center gap-4 rounded-xl border-2 border-dashed p-4 transition-all cursor-pointer select-none
          ${value ? "border-primary/40 bg-primary/5" : "border-white/10 hover:border-white/25 bg-white/[0.02]"}`}
      >
        <input ref={inputRef} type="file" accept="image/*" className="sr-only" onChange={handleChange} />
        {loading ? (
          <div className="h-16 w-16 rounded-lg bg-white/5 flex items-center justify-center shrink-0 border border-white/10">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : value ? (
          <img src={value} alt="preview" className="h-16 w-16 rounded-lg object-cover shrink-0 border border-white/10" />
        ) : (
          <div className="h-16 w-16 rounded-lg bg-white/5 flex items-center justify-center shrink-0 border border-white/10">
            <Upload className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          {value ? (
            <p className="text-sm font-medium text-primary">Uploaded ✓</p>
          ) : (
            <p className="text-sm font-medium">{hint}</p>
          )}
          <p className="text-xs text-muted-foreground mt-0.5">JPG, PNG, GIF · Max 5 MB</p>
        </div>
        {value && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(null); }}
            className="absolute top-2 right-2 h-6 w-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

// ── Confirmation screen ──────────────────────────────────────────────────────

function ConfirmationScreen({ email }: { email: string }) {
  return (
    <div className="text-center space-y-4 py-8">
      <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
        <Mail className="h-7 w-7 text-primary" />
      </div>
      <h2 className="text-xl font-bold">Check your inbox</h2>
      <p className="text-muted-foreground text-sm max-w-xs mx-auto">
        We sent a confirmation link to <span className="text-foreground font-medium">{email}</span>. Click it to activate your account, then sign in.
      </p>
      <a href="/login" className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors mt-2">
        Go to login
      </a>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function Register() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [accountType, setAccountType] = useState<"contributor" | "project">("contributor");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null); // email awaiting confirmation

  const createUser = useCreateUser();
  const createProject = useCreateProject();

  // ── Contributor form
  const cForm = useForm<ContributorValues>({
    resolver: zodResolver(contributorSchema),
    defaultValues: {
      email: "", password: "",
      display_name: "", role_title: "", bio: "",
      contact_x: "", contact_discord: "", contact_telegram: "", contact_email: "",
    },
  });

  // ── Project form
  const pForm = useForm<ProjectValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: { admin_email: "", password: "", project_name: "", description: "", website_url: "", x_handle: "" },
  });

  // ── Submit: contributor
  async function onContributorSubmit(values: ContributorValues) {
    setIsPending(true);
    try {
      // 1. Create Supabase auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
      });

      if (authError) {
        toast({ title: "Registration failed", description: authError.message, variant: "destructive" });
        return;
      }

      const uid = authData.user?.id;
      if (!uid) {
        toast({ title: "Registration failed", description: "Could not create account. Please try again.", variant: "destructive" });
        return;
      }

      // 2. Create profile record linked to auth uid
      // Cast to any: the server accepts `id` at creation time, but the generated
      // UserInput type omits it (it's server-set in normal updates).
      await createUser.mutateAsync({
        data: {
          id: uid,
          account_type: "contributor",
          display_name: values.display_name,
          role_title: values.role_title || undefined,
          bio: values.bio || undefined,
          avatar_url: avatarUrl || undefined,
          contact_x: values.contact_x || undefined,
          contact_discord: values.contact_discord || undefined,
          contact_telegram: values.contact_telegram || undefined,
          contact_email: values.contact_email || undefined,
        } as any, // `id` accepted by server but omitted from generated UserInput type
      });

      // If Supabase returned a live session (email confirmation disabled), go straight to profile.
      // Otherwise show the "check your inbox" screen.
      if (authData.session) {
        setLocation(`/contributors/${uid}`);
      } else {
        setConfirming(values.email);
      }
    } catch (e: any) {
      toast({
        title: "Registration failed",
        description: e?.data?.error || e?.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsPending(false);
    }
  }

  // ── Submit: project (2-step: auth → user → project)
  async function onProjectSubmit(values: ProjectValues) {
    setIsPending(true);
    try {
      // 1. Create Supabase auth user (admin_email doubles as login email)
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: values.admin_email,
        password: values.password,
      });

      if (authError) {
        toast({ title: "Registration failed", description: authError.message, variant: "destructive" });
        return;
      }

      const uid = authData.user?.id;
      if (!uid) {
        toast({ title: "Registration failed", description: "Could not create account. Please try again.", variant: "destructive" });
        return;
      }

      // 2. Create user account for the project admin
      const user = await createUser.mutateAsync({
        data: {
          id: uid,
          account_type: "project",
          display_name: values.project_name,
        } as any, // `id` accepted by server but omitted in generated type
      });

      // 3. Create the project record linked to that user
      await createProject.mutateAsync({
        data: {
          name: values.project_name,
          description: values.description,
          owner_id: user.id,
          logo_url: logoUrl || undefined,
          admin_email: values.admin_email, // accepted by server, omitted from generated ProjectInput
          website_url: values.website_url || undefined,
          x_handle: values.x_handle || undefined,
        } as any,
      });

      // Same as contributor path: if Supabase already has a live session
      // (email confirmation disabled), go straight to the dashboard.
      if (authData.session) {
        setLocation("/admin");
      } else {
        setConfirming(values.admin_email);
      }
    } catch (e: any) {
      toast({
        title: "Registration failed",
        description: e?.data?.error || e?.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsPending(false);
    }
  }

  // Show confirmation screen after successful signup
  if (confirming) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-2xl">
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl">
          <CardContent className="pt-6">
            <ConfirmationScreen email={confirming} />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">

      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Join Vouched</h1>
        <p className="text-muted-foreground">
          No wallet required. Your credentials live onchain — you just need an account.
        </p>
      </div>

      {/* Type toggle */}
      <div className="grid grid-cols-2 gap-3 mb-8">
        {(["contributor", "project"] as const).map((type) => {
          const Icon = type === "contributor" ? Shield : LayoutGrid;
          const active = accountType === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => setAccountType(type)}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-5 transition-all text-left
                ${active
                  ? "border-primary bg-primary/8 text-foreground"
                  : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"
                }`}
            >
              <Icon className={`h-7 w-7 ${active ? "text-primary" : ""}`} />
              <span className="font-semibold text-base capitalize">{type}</span>
              <span className="text-xs text-center leading-snug">
                {type === "contributor"
                  ? "I do work and earn onchain credentials"
                  : "I run a project and issue credentials to contributors"}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Contributor form ── */}
      {accountType === "contributor" && (
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl">
          <CardContent className="pt-6">
            <Form {...cForm}>
              <form onSubmit={cForm.handleSubmit(onContributorSubmit)} className="space-y-5">

                {/* Account credentials */}
                <div className="space-y-3 pb-2 border-b border-white/5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Account</p>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={cForm.control} name="email" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email <span className="text-primary">*</span></FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="you@example.com" className="bg-background/50" autoComplete="email" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={cForm.control} name="password" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password <span className="text-primary">*</span></FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="Min 8 characters" className="bg-background/50" autoComplete="new-password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                </div>

                {/* Profile */}
                <div className="space-y-4 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Profile</p>

                  <ImageUpload
                    label="Profile Photo"
                    hint="Click to upload your photo"
                    bucket="avatars"
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={cForm.control} name="display_name" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Display Name <span className="text-primary">*</span></FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. cryptowizard" className="bg-background/50" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={cForm.control} name="role_title" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role / Title <span className="text-primary">*</span></FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Community Lead" className="bg-background/50" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <FormField control={cForm.control} name="bio" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bio <span className="text-muted-foreground text-xs font-normal">(optional)</span></FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Tell us about your work and what you contribute to..."
                          className="bg-background/50 min-h-[88px] resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {/* Contact links */}
                  <div className="space-y-3 pt-1">
                    <div>
                      <p className="text-sm font-medium">Contact Links</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Optional — shown as clickable buttons on your public profile
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <FormField control={cForm.control} name="contact_x" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1.5 text-xs text-muted-foreground font-normal">
                            <Twitter className="h-3 w-3" /> X (Twitter)
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="@handle" className="bg-background/50 text-sm" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />

                      <FormField control={cForm.control} name="contact_discord" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1.5 text-xs text-muted-foreground font-normal">
                            <MessageCircle className="h-3 w-3" /> Discord
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="username" className="bg-background/50 text-sm" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />

                      <FormField control={cForm.control} name="contact_telegram" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1.5 text-xs text-muted-foreground font-normal">
                            <Send className="h-3 w-3" /> Telegram
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="@handle" className="bg-background/50 text-sm" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />

                      <FormField control={cForm.control} name="contact_email" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1.5 text-xs text-muted-foreground font-normal">
                            <Mail className="h-3 w-3" /> Public Email
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="you@example.com" className="bg-background/50 text-sm" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>
                  </div>
                </div>

                <Button type="submit" className="w-full h-11 mt-2" disabled={isPending}>
                  {isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Creating account...</>
                    : "Create Contributor Profile"
                  }
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Already have an account?{" "}
                  <a href="/login" className="text-primary hover:underline">Sign in</a>
                </p>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      {/* ── Project form ── */}
      {accountType === "project" && (
        <Card className="border-white/10 bg-card/40 backdrop-blur-xl">
          <CardContent className="pt-6">
            <Form {...pForm}>
              <form onSubmit={pForm.handleSubmit(onProjectSubmit)} className="space-y-5">

                {/* Account credentials */}
                <div className="space-y-3 pb-2 border-b border-white/5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Account</p>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={pForm.control} name="admin_email" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Admin Email <span className="text-primary">*</span></FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="admin@project.xyz" className="bg-background/50" autoComplete="email" {...field} />
                        </FormControl>
                        <FormDescription className="text-xs">Your login email — also receives contribution requests</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={pForm.control} name="password" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password <span className="text-primary">*</span></FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="Min 8 characters" className="bg-background/50" autoComplete="new-password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                </div>

                {/* Project details */}
                <div className="space-y-4 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Project</p>

                  <ImageUpload
                    label="Project Logo"
                    hint="Click to upload your project logo"
                    bucket="logos"
                    value={logoUrl}
                    onChange={setLogoUrl}
                  />

                  <FormField control={pForm.control} name="project_name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Name <span className="text-primary">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Monad DAO" className="bg-background/50" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={pForm.control} name="description" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description <span className="text-primary">*</span></FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="What does your project do? What kind of contributions do you recognise?"
                          className="bg-background/50 min-h-[88px] resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={pForm.control} name="website_url" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm text-muted-foreground font-normal">
                          Website <span className="text-xs">(optional)</span>
                        </FormLabel>
                        <FormControl>
                          <Input placeholder="https://..." className="bg-background/50 text-sm" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={pForm.control} name="x_handle" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-1.5 text-sm text-muted-foreground font-normal">
                          <Twitter className="h-3 w-3" /> X Handle <span className="text-xs">(optional)</span>
                        </FormLabel>
                        <FormControl>
                          <Input placeholder="@project" className="bg-background/50 text-sm" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                </div>

                <Button type="submit" className="w-full h-11 mt-2" disabled={isPending}>
                  {isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Registering project...</>
                    : "Register Project"
                  }
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Already have an account?{" "}
                  <a href="/login" className="text-primary hover:underline">Sign in</a>
                </p>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
