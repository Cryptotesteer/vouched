import { useGetStats, useListContributions, useListUsers, useListProjects } from "@workspace/api-client-react";
import { Link } from "wouter";
import { ArrowRight, ShieldCheck, Hexagon, Users, Building2, Briefcase, Zap } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { ProjectPassportCard } from "@/components/project-passport-card";

// ── activity event type colours ────────────────────────────────
const EVENT_STYLES: Record<string, { dot: string; badge: string; label: string }> = {
  contributor_registered: { dot: "bg-primary", badge: "bg-primary/10 text-primary border-primary/20", label: "New Contributor" },
  project_onboarded:     { dot: "bg-purple-500", badge: "bg-purple-500/10 text-purple-400 border-purple-500/20", label: "New Project" },
  contribution_submitted:{ dot: "bg-yellow-500", badge: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20", label: "Submission" },
  credential_approved:   { dot: "bg-green-500", badge: "bg-green-500/10 text-green-400 border-green-500/20", label: "Credential Issued" },
};

// ── Contributor mini-passport card ─────────────────────────────
type MiniPassportProps = {
  user: { id: string; display_name: string; avatar_url?: string | null; role_title?: string | null };
  credentialCount: number;
  topProjects: string[];
};

function MiniPassport({ user, credentialCount, topProjects }: MiniPassportProps) {
  return (
    <Link href={`/contributors/${user.id}`}>
      <Card className="bg-card/40 border-primary/20 backdrop-blur-sm overflow-hidden group hover:bg-card/60 transition-all hover:border-primary/40 cursor-pointer relative">
        <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-primary to-transparent opacity-50" />
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {user.avatar_url && (
                <img
                  src={user.avatar_url}
                  alt={user.display_name}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                />
              )}
              <span className="text-sm font-bold text-primary">{user.display_name?.[0]?.toUpperCase() ?? "?"}</span>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">{user.display_name}</p>
              {user.role_title && <p className="text-xs text-primary/70 truncate">{user.role_title}</p>}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1 mb-3">
            {topProjects.slice(0, 3).map((name, i) => (
              <Badge key={i} variant="outline" className="bg-background/60 text-muted-foreground border-white/10 text-[10px]">{name}</Badge>
            ))}
          </div>
          <div className="flex items-center justify-between text-xs border-t border-white/5 pt-3">
            <span className="text-muted-foreground font-mono">{credentialCount} credential{credentialCount !== 1 ? "s" : ""}</span>
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[9px]">VERIFIED</Badge>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

// ── Main page ──────────────────────────────────────────────────
export default function Home() {
  const { data: stats, isLoading: isLoadingStats } = useGetStats();
  const { data: allIssuedContributions } = useListContributions({ status: "issued" });
  const { data: allContributions } = useListContributions({});
  const { data: users } = useListUsers();
  const { data: projects } = useListProjects();

  const [activity, setActivity] = useState<{ type: string; label: string; timestamp: string }[] | null>(null);
  const [windowStart, setWindowStart] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      const ctrl = new AbortController();
      fetch("/api/activity", { signal: ctrl.signal })
        .then((r) => r.json())
        .then((data: { type: string; label: string; timestamp: string }[]) => {
          if (!cancelled) {
            setActivity(prev => {
              // Only reset window on first load (prev === null)
              if (prev === null) setWindowStart(0);
              return data;
            });
          }
        })
        .catch(() => { if (!cancelled) setActivity(prev => prev ?? []); });
      return ctrl;
    };

    const ctrl = load();
    const interval = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      ctrl.abort();
      clearInterval(interval);
    };
  }, []);

  // Rolling ticker: cycle through all events every 3 s whenever there are 2+
  useEffect(() => {
    if (!activity || activity.length < 2) { setWindowStart(0); return; }
    const t = setInterval(() => {
      setWindowStart(prev => (prev + 1) % activity.length);
    }, 3000);
    return () => clearInterval(t);
  }, [activity?.length]);

  const getProjectName = (id: string) =>
    projects?.find(p => p.id === id)?.name ?? `Project ${id.slice(0, 6)}`;

  // Top contributor by credential count
  const credentialsByContributor = (allIssuedContributions ?? []).reduce<Record<string, typeof allIssuedContributions>>((acc, c) => {
    if (!acc[c.contributor_id]) acc[c.contributor_id] = [];
    acc[c.contributor_id]!.push(c);
    return acc;
  }, {});

  const topContributorId = Object.entries(credentialsByContributor).sort((a, b) => b[1]!.length - a[1]!.length)[0]?.[0];
  const topContributorUser = users?.find(u => u.id === topContributorId);
  const topContributorCredentials = topContributorId ? (credentialsByContributor[topContributorId] ?? []) : [];

  // Top 6 contributors for "Recent Proofs of Work"
  const topContributors = Object.entries(credentialsByContributor)
    .sort((a, b) => b[1]!.length - a[1]!.length)
    .slice(0, 6)
    .map(([uid, creds]) => ({
      user: users?.find(u => u.id === uid),
      credentialCount: creds!.length,
      topProjects: [...new Set(creds!.map(c => getProjectName(c.project_id)))],
    }))
    .filter(item => item.user != null) as {
      user: NonNullable<typeof users>[number];
      credentialCount: number;
      topProjects: string[];
    }[];

  return (
    <div className="container mx-auto px-4 space-y-32 py-16 md:py-24">

      {/* ── Hero ────────────────────────────────────────────── */}
      <section className="flex flex-col items-center text-center space-y-8 max-w-4xl mx-auto">
        <p className="text-sm font-semibold tracking-widest text-primary/80 uppercase">Where work gets witnessed.</p>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground leading-tight">
          Developers have GitHub.<br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-400">
            Community contributors have Vouched.
          </span>
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
          A verified, onchain work history for Web3 community managers, moderators, ambassadors, creators, and contributors. Build a living Project Passport approved by the projects you've worked with and independently verifiable on Monad.
        </p>
        <div className="flex items-center gap-4 pt-4 flex-wrap justify-center">
          <Link href="/register" className="inline-flex h-12 items-center justify-center rounded-md bg-primary px-8 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90">
            Create Your Profile <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
          <Link href="/contributors" className="inline-flex h-12 items-center justify-center rounded-md border border-white/10 bg-background/50 backdrop-blur-sm px-8 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-white/5 hover:text-foreground">
            Explore a Passport
          </Link>
        </div>
      </section>

      {/* ── Live stats ──────────────────────────────────────── */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto w-full">
        {[
          { label: "Credentials Issued", value: isLoadingStats ? "..." : stats?.total_credentials ?? 0 },
          { label: "Contributors", value: isLoadingStats ? "..." : stats?.total_contributors ?? 0 },
          { label: "Projects", value: isLoadingStats ? "..." : stats?.total_projects ?? 0 },
          { label: "Work Submitted", value: isLoadingStats ? "..." : stats?.total_contributions ?? 0 },
        ].map(s => (
          <div key={s.label} className="border border-white/5 bg-card/40 backdrop-blur-sm p-6 rounded-xl flex flex-col gap-1 text-center hover:bg-card/60 transition-colors">
            <div className="text-3xl font-bold font-mono tracking-tight">{String(s.value)}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </section>

      {/* ── Project Passport showcase ────────────────────────── */}
      <section className="max-w-4xl mx-auto w-full">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-tight mb-3">See a Project Passport</h2>
          <p className="text-muted-foreground">Every verified contributor builds an onchain record. This is what it looks like.</p>
        </div>
        {(() => {
          // Build up to 4 cards — one per unique (contributor × project) pair
          type ShowcasePair = { contributorId: string; projectId: string; credentials: any[] };
          const pairs: ShowcasePair[] = Object.values(
            (allIssuedContributions ?? []).reduce<Record<string, ShowcasePair>>((acc, c) => {
              const key = `${c.contributor_id}:${c.project_id}`;
              if (!acc[key]) acc[key] = { contributorId: c.contributor_id, projectId: c.project_id, credentials: [] };
              acc[key]!.credentials.push(c);
              return acc;
            }, {})
          ).slice(0, 4);

          if (pairs.length === 0) {
            return (
              <div className="w-full max-w-sm mx-auto h-[480px] rounded-2xl border border-white/5 bg-card/30 flex flex-col items-center justify-center text-center px-8 gap-4">
                <Hexagon className="w-10 h-10 text-primary/30" />
                <p className="text-muted-foreground text-sm">The first Project Passport will appear here soon.</p>
              </div>
            );
          }

          return (
            <div className={pairs.length === 1
              ? "grid gap-6 mx-auto w-full max-w-sm"
              : "grid grid-cols-1 md:grid-cols-2 gap-6 mx-auto w-full max-w-4xl"
            }>
              {pairs.map(({ contributorId, projectId, credentials }) => {
                const contributor = users?.find(u => u.id === contributorId);
                const projectData = projects?.find(p => p.id === projectId);
                if (!contributor || !projectData) return null;
                return (
                  <ProjectPassportCard
                    key={`${contributorId}:${projectId}`}
                    project={{
                      id: projectData.id,
                      name: projectData.name ?? `Project ${projectData.id.slice(0, 6)}`,
                      logo_url: (projectData as any).logo_url,
                      color: (projectData as any).color,
                    }}
                    user={contributor}
                    credentials={(credentials ?? []).map(c => ({
                      id: c.id,
                      description: c.description,
                      tx_hash: c.tx_hash,
                      credential_id_onchain: c.credential_id_onchain,
                      created_at: typeof c.created_at === "string" ? c.created_at : (c.created_at as Date).toISOString(),
                      status: c.status,
                    }))}
                  />
                );
              })}
            </div>
          );
        })()}
      </section>

      {/* ── Audience sections ────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto w-full">
        <div className="border border-white/5 bg-card/30 rounded-2xl p-8 flex flex-col gap-3 hover:bg-card/50 transition-colors">
          <div className="p-3 rounded-xl bg-primary/10 w-fit">
            <Users className="w-5 h-5 text-primary" />
          </div>
          <h3 className="text-lg font-semibold">Contributors</h3>
          <p className="text-sm text-muted-foreground">Build your reputation.</p>
        </div>
        <div className="border border-white/5 bg-card/30 rounded-2xl p-8 flex flex-col gap-3 hover:bg-card/50 transition-colors">
          <div className="p-3 rounded-xl bg-purple-500/10 w-fit">
            <Building2 className="w-5 h-5 text-purple-400" />
          </div>
          <h3 className="text-lg font-semibold">Organizations</h3>
          <p className="text-sm text-muted-foreground">Verify or recognize contributors.</p>
        </div>
        <div className="border border-white/5 bg-card/30 rounded-2xl p-8 flex flex-col gap-3 hover:bg-card/50 transition-colors">
          <div className="p-3 rounded-xl bg-green-500/10 w-fit">
            <Briefcase className="w-5 h-5 text-green-400" />
          </div>
          <h3 className="text-lg font-semibold">Recruiters</h3>
          <p className="text-sm text-muted-foreground">Trust work, not screenshots.</p>
        </div>
      </section>

      {/* ── Live Activity ───────────────────────────────────── */}
      <section className="max-w-2xl mx-auto w-full space-y-6">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight">Live Activity</h2>
          <span className="ml-1 w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        </div>

        {activity === null ? (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="h-14 rounded-xl bg-card/30 border border-white/5 animate-pulse" />
            ))}
          </div>
        ) : activity.length === 0 ? (
          <div className="border border-white/5 bg-card/30 rounded-xl p-8 text-center text-muted-foreground text-sm">
            No activity yet — be the first to register.
          </div>
        ) : (
          <div className="space-y-3">
            {activity.slice(windowStart, windowStart + 5).map((event, i) => {
              const style = EVENT_STYLES[event.type] ?? EVENT_STYLES["contribution_submitted"]!;
              return (
                <div
                  key={event.timestamp + event.type}
                  className="flex items-center gap-4 border border-white/5 bg-card/30 rounded-xl px-5 py-4 hover:bg-card/50 transition-colors animate-in fade-in slide-in-from-bottom-2 duration-500"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${style.dot}`} />
                  <p className="text-sm text-foreground/90 flex-1 min-w-0 truncate">{event.label}</p>
                  <Badge variant="outline" className={`text-[9px] border flex-shrink-0 ${style.badge}`}>{style.label}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Recent Proofs of Work ────────────────────────────── */}
      <section className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Recent Proofs of Work</h2>
            <p className="text-sm text-muted-foreground mt-1">Contributors with verified onchain credentials</p>
          </div>
          <Link href="/contributors" className="text-sm font-medium text-primary hover:underline flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {!allIssuedContributions ? (
          <div className="h-64 flex items-center justify-center border border-white/5 rounded-xl bg-card/50">
            <div className="animate-pulse flex items-center gap-2 text-muted-foreground">
              <Hexagon className="w-5 h-5 animate-spin" />
              Loading credentials...
            </div>
          </div>
        ) : topContributors.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center border border-white/5 rounded-xl bg-card/50 text-muted-foreground">
            <ShieldCheck className="w-8 h-8 mb-2 opacity-50" />
            <p>No credentials issued yet. Be the first.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {topContributors.map(({ user, credentialCount, topProjects }) => (
              <MiniPassport key={user.id} user={user} credentialCount={credentialCount} topProjects={topProjects} />
            ))}
          </div>
        )}
      </section>

    </div>
  );
}
