import { useState } from "react";
import { Hexagon, ShieldCheck, ExternalLink } from "lucide-react";

// ── Deterministic accent colour fallback ─────────────────────────────────────
const PALETTE = ["#7c3aed", "#2563eb", "#059669", "#d97706", "#dc2626", "#db2777", "#0891b2"];

function getAccent(project: { id: string; color?: string | null }): string {
  if (project.color) return project.color;
  const hash = project.id.split("").reduce((n, c) => n + c.charCodeAt(0), 0);
  return PALETTE[hash % PALETTE.length]!;
}

// ── Types ─────────────────────────────────────────────────────────────────────
export type PassportCredential = {
  id: string;
  description: string;
  tx_hash?: string | null;
  credential_id_onchain?: number | null;
  created_at: string;
  status: string;
};

export type PassportProject = {
  id: string;
  name: string;
  logo_url?: string | null;
  color?: string | null;
};

export type PassportUser = {
  display_name: string;
  avatar_url?: string | null;
  role_title?: string | null;
};

type Props = {
  project: PassportProject;
  user: PassportUser;
  credentials: PassportCredential[];
};

// ── Component ─────────────────────────────────────────────────────────────────
export function ProjectPassportCard({ project, user, credentials }: Props) {
  const [flipped, setFlipped] = useState(false);
  const accent = getAccent(project);

  return (
    <div
      className="relative w-full max-w-sm mx-auto select-none"
      style={{ perspective: "1200px", height: "480px" }}
      onClick={() => setFlipped((f) => !f)}
    >
      <div
        className="relative w-full h-full transition-transform duration-700 cursor-pointer"
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* ── FRONT ─────────────────────────────────────────────────────── */}
        <div
          className="absolute inset-0 rounded-2xl bg-card/60 backdrop-blur-sm overflow-hidden"
          style={{ backfaceVisibility: "hidden", border: `1px solid ${accent}50` }}
        >
          {/* Accent left stripe */}
          <div
            className="absolute top-0 left-0 w-[3px] h-full"
            style={{ background: `linear-gradient(to bottom, ${accent}, transparent)` }}
          />
          {/* Background glow */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: `radial-gradient(ellipse at top right, ${accent}18, transparent 65%)` }}
          />

          <div className="p-7 h-full flex flex-col">
            {/* Header row */}
            <div className="flex items-center justify-between mb-5">
              <span
                className="text-[10px] font-bold tracking-[0.2em] uppercase"
                style={{ color: accent }}
              >
                PROJECT PASSPORT
              </span>
              <Hexagon className="w-4 h-4 fill-current opacity-70" style={{ color: accent }} />
            </div>

            {/* Project identity */}
            <div className="flex items-center gap-2.5 mb-6">
              <div
                className="relative w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden"
                style={{ background: `${accent}20`, border: `1px solid ${accent}40` }}
              >
                {project.logo_url && (
                  <img
                    src={project.logo_url}
                    alt={project.name}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                  />
                )}
                <span style={{ color: accent }}>{project.name[0]?.toUpperCase()}</span>
              </div>
              <h2 className="text-base font-bold tracking-tight truncate">{project.name}</h2>
            </div>

            {/* Contributor block */}
            <div className="flex items-center gap-4">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.display_name}
                  className="w-16 h-16 rounded-full object-cover border-2 shrink-0"
                  style={{ borderColor: `${accent}50` }}
                />
              ) : (
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center border-2 text-xl font-bold shrink-0"
                  style={{ borderColor: `${accent}50`, background: `${accent}18`, color: accent }}
                >
                  {user.display_name[0]?.toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-bold text-lg leading-tight truncate">{user.display_name}</p>
                {user.role_title && (
                  <p className="text-sm mt-0.5 truncate" style={{ color: accent }}>
                    {user.role_title}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Verified by {project.name}
                </p>
              </div>
            </div>

            <div className="flex-1" />

            {/* Credential count + badge */}
            <div className="flex items-center gap-2.5 mb-4">
              <span className="text-sm font-mono text-muted-foreground">
                {credentials.length} Verified Contribution{credentials.length !== 1 ? "s" : ""}
              </span>
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                style={{ background: `${accent}15`, color: accent, border: `1px solid ${accent}35` }}
              >
                <ShieldCheck className="w-2.5 h-2.5" /> Verified
              </span>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-white/5 pt-3">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Hexagon className="w-3.5 h-3.5" />
                <span className="text-xs font-semibold">Vouched</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: accent }}
                >
                  Verified
                </span>
                <span
                  className="w-1.5 h-1.5 rounded-full animate-pulse"
                  style={{ background: accent }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── BACK ──────────────────────────────────────────────────────── */}
        <div
          className="absolute inset-0 rounded-2xl bg-card/60 backdrop-blur-sm overflow-hidden"
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            border: `1px solid ${accent}50`,
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: `radial-gradient(ellipse at bottom left, ${accent}12, transparent 65%)` }}
          />

          <div className="p-7 h-full flex flex-col">
            {/* Back header */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground">
                  Credential Timeline
                </p>
                <p className="text-sm font-bold mt-0.5">{project.name}</p>
              </div>
              <ShieldCheck className="w-5 h-5" style={{ color: accent }} />
            </div>

            {/* Timeline entries */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
              {credentials.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl p-3 border border-white/5 bg-background/40"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {c.credential_id_onchain != null
                        ? `#${String(c.credential_id_onchain).padStart(4, "0")}`
                        : "#–"}
                    </span>
                    <span
                      className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full"
                      style={{
                        background: "#22c55e18",
                        color: "#4ade80",
                        border: "1px solid #22c55e30",
                      }}
                    >
                      Verified
                    </span>
                  </div>

                  <p className="text-xs text-foreground/80 leading-relaxed line-clamp-2 mb-1.5">
                    {c.description}
                  </p>

                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {new Date(c.created_at).toLocaleDateString()}
                    </span>
                    {c.tx_hash && (
                      <a
                        href={`https://monadexplorer.com/tx/${c.tx_hash}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[10px] flex items-center gap-0.5 hover:underline transition-opacity hover:opacity-80"
                        style={{ color: accent }}
                      >
                        View on Monad <ExternalLink className="w-2.5 h-2.5 ml-0.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Back footer */}
            <div className="border-t border-white/5 pt-3 mt-3 text-center">
              <span className="text-[10px] text-muted-foreground">← Tap to flip</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
