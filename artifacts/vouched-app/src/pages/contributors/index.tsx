import { useListUsers, useListProjects, useListContributions } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { User, ShieldCheck, Building2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useMemo } from "react";

export default function Explore() {
  const { data: users, isLoading: isLoadingUsers } = useListUsers({ account_type: "contributor" });
  const { data: projects, isLoading: isLoadingProjects } = useListProjects();
  const { data: issuedContributions } = useListContributions({ status: "issued" });

  // Count unique contributors per project from issued credentials
  const contributorCountByProject = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const c of issuedContributions ?? []) {
      if (!map[c.project_id]) map[c.project_id] = new Set();
      map[c.project_id]!.add(c.contributor_id);
    }
    return Object.fromEntries(
      Object.entries(map).map(([pid, set]) => [pid, set.size])
    );
  }, [issuedContributions]);

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">Explore</h1>
          <p className="text-muted-foreground mt-2 text-lg">
            Contributors proving their work and projects issuing credentials onchain.
          </p>
        </div>

        <Tabs defaultValue="contributors">
          <TabsList className="mb-6">
            <TabsTrigger value="contributors">Contributors</TabsTrigger>
            <TabsTrigger value="projects">Projects</TabsTrigger>
          </TabsList>

          {/* ── Contributors tab ── */}
          <TabsContent value="contributors">
            {isLoadingUsers ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="border-white/5 bg-card/40">
                    <CardHeader className="flex flex-row items-center gap-4 pb-2">
                      <Skeleton className="h-12 w-12 rounded-full" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-3 w-2/3" />
                      </div>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            ) : users?.length === 0 ? (
              <div className="text-center py-24 border border-dashed border-white/10 rounded-xl bg-card/20">
                <User className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-medium text-foreground">No contributors yet</h3>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {users?.map((user) => (
                  <Link key={user.id} href={`/contributors/${user.id}`}>
                    <Card className="border-white/10 bg-card/40 hover:bg-card/60 hover:border-primary/50 transition-all cursor-pointer h-full group">
                      <CardHeader className="flex flex-row items-center gap-4 pb-4">
                        <div className="h-12 w-12 rounded-full bg-gradient-to-br from-primary/40 to-primary/10 flex items-center justify-center border border-primary/20 shrink-0 overflow-hidden">
                          {(user as any).avatar_url ? (
                            <img src={(user as any).avatar_url} alt={user.display_name} className="h-full w-full object-cover" />
                          ) : (
                            <User className="h-6 w-6 text-primary" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg truncate group-hover:text-primary transition-colors">
                            {user.display_name}
                          </CardTitle>
                          <CardDescription className="text-xs truncate mt-0.5 text-muted-foreground">
                            Vouched contributor
                          </CardDescription>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <ShieldCheck className="w-4 h-4 text-primary/70" />
                          View credentials
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Projects tab ── */}
          <TabsContent value="projects">
            {isLoadingProjects ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="border-white/5 bg-card/40">
                    <CardHeader className="flex flex-row items-center gap-4 pb-2">
                      <Skeleton className="h-12 w-12 rounded-xl" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            ) : projects?.length === 0 ? (
              <div className="text-center py-24 border border-dashed border-white/10 rounded-xl bg-card/20">
                <Building2 className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-medium text-foreground">No projects yet</h3>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {projects?.map((project) => {
                  const verifiedCount = contributorCountByProject[project.id] ?? 0;
                  const accentColor = (project as any).color ?? "#7c3aed";
                  return (
                    <Link key={project.id} href={`/projects/${project.id}`} className="block h-full">
                      <Card
                        className="border-white/10 bg-card/40 hover:bg-card/60 hover:border-primary/30 transition-all cursor-pointer h-full overflow-hidden"
                        style={{ borderColor: `${accentColor}30` }}
                      >
                        {/* Accent stripe */}
                        <div className="h-1 w-full" style={{ background: accentColor }} />
                        <CardHeader className="flex flex-row items-center gap-4 pb-4 pt-4">
                          <div
                            className="relative h-12 w-12 rounded-xl flex items-center justify-center border shrink-0 overflow-hidden"
                            style={{ borderColor: `${accentColor}40`, background: `${accentColor}15` }}
                          >
                            {(project as any).logo_url && (
                              <img
                                src={(project as any).logo_url}
                                alt={project.name}
                                className="absolute inset-0 h-full w-full object-cover"
                                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                              />
                            )}
                            <Building2 className="h-6 w-6" style={{ color: accentColor }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <CardTitle className="text-lg truncate">{project.name}</CardTitle>
                            {(project as any).description && (
                              <CardDescription className="text-xs mt-0.5 line-clamp-1 text-muted-foreground">
                                {(project as any).description}
                              </CardDescription>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <ShieldCheck className="w-4 h-4" style={{ color: accentColor }} />
                            {verifiedCount === 0
                              ? "No verified contributors yet"
                              : `${verifiedCount} verified contributor${verifiedCount !== 1 ? "s" : ""}`}
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
