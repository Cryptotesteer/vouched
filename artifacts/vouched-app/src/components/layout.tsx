import { Link, useLocation } from "wouter";
import { Hexagon, LogOut, User } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export function Shell({ children }: { children: React.ReactNode }) {
  const [, setLocation] = useLocation();
  const { user, profile, isLoading, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    setLocation("/");
  }

  return (
    <div className="min-h-[100dvh] flex flex-col w-full bg-background text-foreground">
      <header className="sticky top-0 z-50 w-full border-b border-white/5 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
          <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
            <Hexagon className="h-6 w-6 text-primary fill-primary/20" />
            <span className="font-bold text-lg tracking-tight font-sans">Vouched</span>
          </Link>

          <nav className="flex items-center gap-5">
            <Link href="/" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
              Home
            </Link>
            <Link href="/contributors" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
              Explore
            </Link>

            {!isLoading && (
              user ? (
                // ── Logged-in state ──
                <div className="flex items-center gap-3">
                  <Link
                    href={profile?.account_type === "project" ? "/admin" : `/contributors/${user.id}`}
                    className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
                  >
                    <User className="h-4 w-4" />
                    {profile?.display_name ?? "My Profile"}
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSignOut}
                    className="h-8 px-3 text-muted-foreground hover:text-foreground gap-1.5"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </Button>
                </div>
              ) : (
                // ── Logged-out state ──
                <div className="flex items-center gap-3">
                  <Link href="/login" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    Register
                  </Link>
                </div>
              )
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/10 via-background to-background pointer-events-none -z-10" />
        {children}
      </main>

      <footer className="border-t border-white/5 py-8 md:py-12">
        <div className="container mx-auto flex flex-col md:flex-row items-center justify-between gap-4 px-4 md:px-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Hexagon className="h-5 w-5" />
            <span className="text-sm font-medium">Vouched</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Onchain proof of work for Web3 contributors. Monad mainnet.
          </p>
        </div>
      </footer>
    </div>
  );
}
