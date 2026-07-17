import { useGetUser, useListContributions, useListProjects } from "@workspace/api-client-react";
import { useParams, useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  User as UserIcon, ShieldCheck, Hexagon, Twitter, MessageCircle,
  Send, Mail, Copy, Check, PlusCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useState } from "react";
import { ProjectPassportCard } from "@/components/project-passport-card";
import type { PassportCredential, PassportProject } from "@/components/project-passport-card";

export default function ContributorDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { user: authUser } = useAuth();
  const [copied, setCopied] = useState(false);

  const { data: user, isLoading: isLoadingUser } = useGetUser(id || "");
  const { data: contributions, isLoading: isLoadingContributions } = useListContributions({
    contributor_id: id,
    status: "issued",
  });
  const { data: projects } = useListProjects();

  const isOwnProfile = authUser?.id === id;

  async function copyProfileLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (isLoadingUser) {
    return (
      <div className="container mx-auto px-4 py-12 text-center text-muted-foreground">
        Loading identity...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-12 text-center text-muted-foreground">
        Contributor not found
      </div>
    );
  }

  const xHandle = (user as any).contact_x?.replace(/^@/, "");

  // Group issued credentials by project
  const credsByProject = (contributions ?? []).reduce<Record<string, PassportCredential[]>>(
    (acc, c) => {
      if (!acc[c.project_id]) acc[c.project_id] = [];
      acc[c.project_id]!.push({
        id: c.id,
        description: c.description,
        tx_hash: c.tx_hash,
        credential_id_onchain: c.credential_id_onchain,
        created_at: typeof c.created_at === "string" ? c.created_at : (c.created_at as Date).toISOString(),
        status: c.status,
      });
      return acc;
    },
    {}
  );

  const passportEntries = Object.entries(credsByProject).map(([projectId, creds]) => {
    const project = projects?.find((p) => p.id === projectId);
    const passportProject: PassportProject = {
      id: projectId,
      name: project?.name ?? `Project ${projectId.slice(0, 6)}`,
      logo_url: project?.logo_url,
      color: (project as any)?.color,
    };
    return { project: passportProject, creds };
  });

  const totalCredentials = contributions?.length ?? 0;

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl space-y-16">

      {/* ── Profile header ──────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row gap-8 items-start md:items-center">

        {/* Avatar */}
        <div className="relative h-32 w-32 rounded-2xl bg-gradient-to-br from-primary/30 to-background flex items-center justify-center border border-primary/20 shrink-0 overflow-hidden">
          {(user as any).avatar_url && (
            <img
              src={(user as any).avatar_url}
              alt={user.display_name}
              className="absolute inset-0 h-full w-full object-cover"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          )}
          <UserIcon className="h-12 w-12 text-primary" />
        </div>

        <div className="space-y-4 flex-1">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">{user.display_name}</h1>
            {(user as any).role_title && (
              <p className="text-muted-foreground text-base mt-1">{(user as any).role_title}</p>
            )}
            <div className="flex items-center gap-3 mt-2">
              <Badge variant="outline" className="text-xs text-muted-foreground border-white/10 bg-white/5">
                Vouched contributor
              </Badge>
              <Badge variant="secondary" className="bg-primary/10 text-primary border-transparent">
                {totalCredentials} Credential{totalCredentials !== 1 ? "s" : ""}
              </Badge>
            </div>
          </div>

          {user.bio && (
            <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">{user.bio}</p>
          )}

          {/* Contact links */}
          {(xHandle || (user as any).contact_discord || (user as any).contact_telegram || (user as any).contact_email) && (
            <div className="flex flex-wrap gap-2">
              {xHandle && (
                <a
                  href={`https://x.com/${xHandle}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-white/20 transition-colors"
                >
                  <Twitter className="h-3 w-3" />@{xHandle}
                </a>
              )}
              {(user as any).contact_discord && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-muted-foreground">
                  <MessageCircle className="h-3 w-3" />{(user as any).contact_discord}
                </span>
              )}
              {(user as any).contact_telegram && (
                <a
                  href={`https://t.me/${(user as any).contact_telegram.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-white/20 transition-colors"
                >
                  <Send className="h-3 w-3" />{(user as any).contact_telegram}
                </a>
              )}
              {(user as any).contact_email && (
                <a
                  href={`mailto:${(user as any).contact_email}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-white/20 transition-colors"
                >
                  <Mail className="h-3 w-3" />{(user as any).contact_email}
                </a>
              )}
            </div>
          )}

          {/* Action row */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {isOwnProfile && (
              <Button size="sm" className="h-9 gap-2" onClick={() => setLocation("/contribute")}>
                <PlusCircle className="h-4 w-4" />
                Add Contribution
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-2 border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
              onClick={copyProfileLink}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy profile link"}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Project Passports ────────────────────────────────────────── */}
      <div className="space-y-8">
        <div className="flex items-center gap-2 border-b border-white/10 pb-4">
          <ShieldCheck className="w-6 h-6 text-primary" />
          <h2 className="text-2xl font-bold">Project Passports</h2>
        </div>

        {isLoadingContributions ? (
          <div className="h-48 flex items-center justify-center border border-white/5 rounded-xl bg-card/20">
            <div className="animate-pulse flex items-center gap-2 text-muted-foreground">
              <Hexagon className="w-5 h-5 animate-spin" />
              Verifying credentials...
            </div>
          </div>
        ) : passportEntries.length === 0 ? (
          <div className="text-center py-24 border border-dashed border-white/10 rounded-xl bg-card/20">
            <ShieldCheck className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
            <p className="text-muted-foreground">No credentials issued yet.</p>
            {isOwnProfile && (
              <Button className="mt-6 gap-2" onClick={() => setLocation("/contribute")}>
                <PlusCircle className="h-4 w-4" />
                Submit your first contribution
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {passportEntries.map(({ project, creds }) => (
              <ProjectPassportCard
                key={project.id}
                project={project}
                user={user as any}
                credentials={creds}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
