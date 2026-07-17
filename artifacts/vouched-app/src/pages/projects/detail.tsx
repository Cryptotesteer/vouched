import { useGetProject, useListContributions, useIssueCredential, useListUsers } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExternalLink, CheckCircle, Clock, Link as LinkIcon, AlertCircle, Building2 } from "lucide-react";
import { formatAddress, formatTxHash } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { getListContributionsQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: project, isLoading: isLoadingProject } = useGetProject(id || "");
  const { data: contributions, isLoading: isLoadingContributions } = useListContributions({ project_id: id });
  const { data: users } = useListUsers();
  
  const issueMutation = useIssueCredential();

  const handleIssue = (contributionId: string) => {
    issueMutation.mutate({ id: contributionId, data: { approved: true } }, {
      onSuccess: () => {
        toast({
          title: "Credential Issued",
          description: "Transaction submitted to Monad. It will be permanent shortly.",
        });
        queryClient.invalidateQueries({ queryKey: getListContributionsQueryKey({ project_id: id }) });
      },
      onError: (err) => {
        toast({
          title: "Issuance Failed",
          description: (err as any)?.error?.error || "Could not issue credential",
          variant: "destructive",
        });
      }
    });
  };

  const handleReject = (contributionId: string) => {
    issueMutation.mutate({ id: contributionId, data: { approved: false } }, {
      onSuccess: () => {
        toast({
          title: "Contribution Rejected",
          description: "The claim has been marked as rejected.",
        });
        queryClient.invalidateQueries({ queryKey: getListContributionsQueryKey({ project_id: id }) });
      }
    });
  };

  const getUserName = (userId: string) => users?.find(u => u.id === userId)?.display_name || "Unknown User";

  if (isLoadingProject) {
    return <div className="container mx-auto px-4 py-12">Loading...</div>;
  }

  if (!project) {
    return <div className="container mx-auto px-4 py-12">Project not found</div>;
  }

  // Only the project owner sees the pending review queue and issue/reject controls
  const isOwner = !!user && project.owner_id === user.id;

  const pendingContributions = contributions?.filter(c => c.status === "pending") || [];
  const issuedCredentials = contributions?.filter(c => c.status === "issued") || [];

  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl space-y-12">
      {/* Header */}
      <div className="border border-white/10 rounded-2xl bg-card/30 backdrop-blur-xl p-8 md:p-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-[100px] pointer-events-none" />
        
        <div className="relative z-10 space-y-6">
          <Badge variant="outline" className="text-primary border-primary/20 bg-primary/5">PROJECT IDENTITY</Badge>
          <div className="flex items-start gap-5">
            {/* Project logo / pfp */}
            <div className="relative h-20 w-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden shrink-0">
              {project.logo_url && (
                <img
                  src={project.logo_url}
                  alt={project.name}
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                />
              )}
              <Building2 className="h-8 w-8 text-primary/40" />
            </div>
            <div className="space-y-3 flex-1 min-w-0">
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight">{project.name}</h1>
              <p className="text-xl text-muted-foreground max-w-2xl leading-relaxed">
                {project.description}
              </p>
              {project.website_url && (
                <a href={project.website_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                  <LinkIcon className="w-4 h-4" /> {project.website_url}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs — pending review is owner-only */}
      <Tabs defaultValue="issued" className="w-full">
        <TabsList className={`grid w-full max-w-[400px] bg-card border border-white/5 ${isOwner ? "grid-cols-2" : "grid-cols-1"}`}>
          <TabsTrigger value="issued" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary">
            Issued Credentials ({issuedCredentials.length})
          </TabsTrigger>
          {isOwner && (
            <TabsTrigger value="pending">
              Pending Review ({pendingContributions.length})
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="issued" className="mt-8">
          {issuedCredentials.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-white/10 rounded-xl">
              <CheckCircle className="mx-auto h-8 w-8 text-muted-foreground/50 mb-3" />
              <p className="text-muted-foreground">No credentials issued by this project yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {issuedCredentials.map(cred => (
                <Card key={cred.id} className="credential-glow bg-card/40 border-primary/20 backdrop-blur-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <CheckCircle className="w-24 h-24 text-primary" />
                  </div>
                  <CardHeader className="pb-3">
                    <Badge variant="outline" className="w-fit bg-primary/10 text-primary border-primary/20 text-[10px] mb-2">
                      ONCHAIN ARTIFACT
                    </Badge>
                    <CardTitle className="text-lg">Issued to {getUserName(cred.contributor_id)}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 relative z-10">
                    <p className="text-sm text-foreground/80 leading-relaxed bg-black/20 p-3 rounded-md border border-white/5">
                      "{cred.description}"
                    </p>
                    <div className="flex flex-col gap-2 pt-2">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Evidence</span>
                        <a href={cred.evidence_url} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1 font-mono">
                          View <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Monad Tx</span>
                        {cred.tx_hash ? (
                          <a href={`https://monadexplorer.com/tx/${cred.tx_hash}`} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1 font-mono">
                            {formatTxHash(cred.tx_hash)} <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span>Pending...</span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="pending" className="mt-8">
          {pendingContributions.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-white/10 rounded-xl">
              <Clock className="mx-auto h-8 w-8 text-muted-foreground/50 mb-3" />
              <p className="text-muted-foreground">No pending contributions to review.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingContributions.map(contrib => (
                <Card key={contrib.id} className="border-yellow-500/20 bg-card/40">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-yellow-500">
                        <AlertCircle className="w-4 h-4" />
                        <span className="text-xs font-semibold tracking-wider">AWAITING REVIEW</span>
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">{new Date(contrib.created_at).toLocaleDateString()}</span>
                    </div>
                    <CardTitle className="text-lg mt-2">Claim by {getUserName(contrib.contributor_id)}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-[1fr_200px] gap-6">
                      <div className="space-y-4">
                        <div className="bg-background/50 p-4 rounded-md text-sm border border-white/5">
                          <p>{contrib.description}</p>
                        </div>
                        <a href={contrib.evidence_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors">
                          <ExternalLink className="w-4 h-4" /> Evidence Link
                        </a>
                      </div>
                      <div className="flex flex-col justify-end gap-2">
                        <Button 
                          onClick={() => handleIssue(contrib.id)}
                          disabled={issueMutation.isPending}
                          className="w-full bg-primary/20 text-primary border border-primary/50 hover:bg-primary hover:text-primary-foreground transition-all"
                        >
                          Issue Credential
                        </Button>
                        <Button 
                          variant="outline" 
                          onClick={() => handleReject(contrib.id)}
                          disabled={issueMutation.isPending}
                          className="w-full border-destructive/50 text-destructive hover:bg-destructive/10"
                        >
                          Reject Claim
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
