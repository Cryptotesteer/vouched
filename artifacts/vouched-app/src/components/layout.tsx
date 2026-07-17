import { Link, useLocation } from "wouter";
import { Hexagon, LogOut, Compass } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export function Shell({ children }: { children: React.ReactNode }) {
  const [, setLocation] = useLocation();
  const { user, profile, isLoading, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    setLocation("/");
  }

  const initial = profile?.display_name?.[0]?.toUpperCase() ?? "?";
  const avatarUrl = (profile as any)?.avatar_url as string | undefined;

  return (
    <div className="min-h-[100dvh] flex flex-col w-full bg-background text-foreground">
      <header className="sticky top-0 z-50 w-full border-b border-white/5 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">

          {/* ── Logo (always links home) ── */}
          <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80 shrink-0">
            <Hexagon className="h-6 w-6 text-primary fill-primary/20" />
            <span className="font-bold text-lg tracking-tight">Vouched</span>
          </Link>

          {/* ── Nav ── */}
          <nav className="flex items-center gap-3 sm:gap-5">

            {/* Explore — compass icon on xs, text on sm+ */}
            <Link
              href="/contributors"
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              <Compass className="h-4 w-4 sm:hidden" aria-hidden />
              <span className="hidden sm:inline">Explore</span>
            </Link>

            {!isLoading && (
              user ? (
                /* ── Logged in ── */
                <div className="flex items-center gap-2 sm:gap-3">

                  {/* Profile link — avatar bubble on mobile, bubble + name on sm+ */}
                  <Link
                    href={profile?.account_type === "project" ? "/admin" : `/contributors/${user.id}`}
                    className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
                  >
                    <div className="relative w-7 h-7 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center overflow-hidden shrink-0">
                      {avatarUrl && (
                        <img
                          src={avatarUrl}
                          alt={profile?.display_name ?? "Profile"}
                          className="absolute inset-0 w-full h-full object-cover"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                        />
                      )}
                      <span className="text-[11px] font-bold text-primary leading-none">{initial}</span>
                    </div>
                    <span className="hidden sm:inline max-w-[110px] truncate">
                      {profile?.display_name ?? "My Profile"}
                    </span>
                  </Link>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSignOut}
                    className="h-8 w-8 sm:w-auto sm:px-3 p-0 text-muted-foreground hover:text-foreground gap-1.5"
                    title="Sign out"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Sign out</span>
                  </Button>
                </div>
              ) : (
                /* ── Logged out ── */
                <div className="flex items-center gap-2 sm:gap-3">
                  <Link
                    href="/login"
                    className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-3 sm:px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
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
