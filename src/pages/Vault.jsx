import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Card from "../components/Card";
import Chip from "../components/Chip";

export default function Vault() {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(location.search);
  const rawRedirect = location.state?.redirectTo || searchParams.get("redirect") || "";
  const redirectTo = typeof rawRedirect === "string" && rawRedirect.startsWith("/") ? rawRedirect : "";

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [vaultModels, setVaultModels] = useState([]);
  const [vaultQuery, setVaultQuery] = useState("");
  const [vaultActiveTags, setVaultActiveTags] = useState(new Set());

  const fetchVaultData = useCallback(async () => {
    if (!supabase) return;
    setIsLoadingModels(true);

    try {
      // 1. Fetch from Database
      const { data: modelsData, error: dbError } = await supabase.from("models").select("*");

      if (dbError) {
        console.error("Database 403 Error:", dbError.message);
        return;
      }

      // 2. Fetch signed thumbnail URLs from Storage
      const modelsWithThumbs = await Promise.all(
        (modelsData || []).map(async (m) => {
          let thumb = m.thumb;
          if (thumb && !thumb.startsWith("http")) {
            const { data, error: storageError } = await supabase.storage.from("vault").createSignedUrl(thumb, 3600);

            if (storageError) {
              console.error("Storage 403 Error for", thumb, ":", storageError.message);
            } else if (data?.signedUrl) {
              thumb = data.signedUrl;
            }
          }
          return { ...m, thumb, isVault: true };
        }),
      );

      setVaultModels(modelsWithThumbs);
    } finally {
      setIsLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setIsChecking(false);
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      if (session) {
        if (redirectTo) {
          navigate(redirectTo, { replace: true });
          return;
        }
        setIsAuthenticated(true);
        setIsChecking(false);
        fetchVaultData();
      } else {
        setIsAuthenticated(false);
        setIsChecking(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      if (!session) {
        setIsAuthenticated(false);
        setVaultModels([]);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchVaultData, navigate, redirectTo]);

  const allVaultTags = useMemo(() => {
    const s = new Set();
    for (const m of vaultModels) {
      for (const t of m.tags || []) s.add(t);
    }
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [vaultModels]);

  const filteredVaultModels = useMemo(() => {
    const q = (vaultQuery || "").toLowerCase().trim();
    const active = [...vaultActiveTags];

    return vaultModels.filter((m) => {
      const hay = [m.name, m.description, m.author, m.software, ...(m.tags || [])].map((v) => (v || "").toString().toLowerCase().trim()).join(" ");

      const passesQuery = !q || hay.includes(q);
      const modelTags = new Set((m.tags || []).map((t) => t.toLowerCase().trim()));
      const passesTags = active.length === 0 || active.every((t) => modelTags.has(t.toLowerCase().trim()));

      return passesQuery && passesTags;
    });
  }, [vaultModels, vaultQuery, vaultActiveTags]);

  const toggleVaultTag = (tag) => {
    setVaultActiveTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const clearVaultTags = () => setVaultActiveTags(new Set());

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!supabase) return;

    setLoading(true);
    setError("");

    const trimmedUsername = username.trim();
    const email = trimmedUsername.includes("@") ? trimmedUsername : `${trimmedUsername}@gemscans.com`;

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (authError) {
      setError("Invalid vault username or password.");
      return;
    }

    if (redirectTo) {
      navigate(redirectTo, { replace: true });
      return;
    }

    setIsAuthenticated(true);
    fetchVaultData();
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setIsAuthenticated(false);
    setUsername("");
    setPassword("");
    setVaultModels([]);
    setVaultQuery("");
    setVaultActiveTags(new Set());
  };

  if (!supabase) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center">
        <h1 className="mb-2 text-2xl font-semibold text-white">Vault Offline</h1>
        <p className="text-white/60">Please check again at a later date.</p>
      </div>
    );
  }

  if (isChecking) return null;

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4">
        <div className="w-full max-w-[400px] rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0b0c10] p-8 shadow-2xl">
          <h1 className="mb-2 text-center text-2xl font-bold tracking-wide text-[#00cfcf]">Vault Access</h1>
          <p className="mb-8 text-center text-sm text-[#aab2c0]">
            {redirectTo ? "Sign in to open the requested vault specimen." : "Enter credentials to view protected gems."}
          </p>

          <form onSubmit={handleLogin} className="flex flex-col gap-5">
            <div>
              <label className="mb-2 block text-[13px] font-medium text-[#e9ecf1]">Username</label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-11 w-full rounded border border-white/20 bg-black/40 px-3 text-[#e9ecf1] outline-none transition-colors focus:border-[#00cfcf]"
                placeholder="username or email"
              />
            </div>

            <div>
              <label className="mb-2 block text-[13px] font-medium text-[#e9ecf1]">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded border border-white/20 bg-black/40 px-3 text-[#e9ecf1] outline-none transition-colors focus:border-[#00cfcf]"
                placeholder="••••••••"
              />
            </div>

            {error && <div className="text-center text-xs font-medium text-red-400">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 cursor-pointer rounded bg-[#00cfcf] px-4 py-3 text-sm font-bold text-black transition-colors hover:bg-cyan-300 disabled:opacity-50"
            >
              {loading ? "Authenticating..." : "Unlock Vault"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-6 sm:px-6 sm:pt-8">
      <div className="mb-6 flex flex-col items-start justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="m-0 text-[clamp(24px,3vw,36px)] font-bold leading-tight tracking-tight text-[#e9ecf1]">The Vault</h1>
          <p className="mt-2 max-w-[600px] text-sm text-[#aab2c0]">Secure collection of high-resolution diamond and precious gem scans.</p>
        </div>
        <button
          onClick={handleLogout}
          className="cursor-pointer rounded border border-white/20 bg-black/40 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/10"
        >
          Lock Vault
        </button>
      </div>

      {!isLoadingModels && vaultModels.length > 0 && (
        <section className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-white/2 p-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {allVaultTags.length > 0 ? (
              <div className="flex items-start gap-3">
                <div className="w-[70px] shrink-0 pt-1.5 text-xs text-muted">Tags</div>
                <div className="flex flex-wrap gap-2">
                  <Chip label="All" isOn={vaultActiveTags.size === 0} onClick={clearVaultTags} />
                  {allVaultTags.map((tag) => (
                    <Chip key={tag} label={tag} isOn={vaultActiveTags.has(tag)} onClick={() => toggleVaultTag(tag)} />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-[70px] shrink-0 text-xs text-muted">Results</div>
                <div className="text-sm text-muted">
                  {filteredVaultModels.length} / {vaultModels.length}
                </div>
              </div>
            )}

            <div className="relative w-full shrink-0 md:w-[280px] lg:w-[320px]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                id="vault-search"
                className="w-full rounded-xl border border-border bg-white/5 py-2 pl-9 pr-8 text-sm text-text outline-none transition-colors placeholder:text-muted/70 focus:border-border2 focus:bg-white/8"
                placeholder="Search vault models, tags, author…"
                autoComplete="off"
                value={vaultQuery}
                onChange={(e) => setVaultQuery(e.target.value)}
              />
              {vaultQuery && (
                <button
                  type="button"
                  onClick={() => setVaultQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0.5 text-xs text-muted hover:text-text"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {allVaultTags.length > 0 && (
            <div className="flex items-center gap-3">
              <div className="w-[70px] shrink-0 text-xs text-muted">Results</div>
              <div className="text-sm text-muted">
                {filteredVaultModels.length} / {vaultModels.length}
              </div>
            </div>
          )}
        </section>
      )}

      {isLoadingModels ? (
        <div className="flex h-[40vh] items-center justify-center">
          <div className="text-[#aab2c0]">Loading vault specimens...</div>
        </div>
      ) : filteredVaultModels.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:gap-6">
          {filteredVaultModels.map((model) => (
            <Card key={model.id} model={model} />
          ))}
        </div>
      ) : vaultModels.length > 0 ? (
        <div className="text-muted">No results.</div>
      ) : (
        <div className="flex h-[40vh] items-center justify-center">
          <div className="text-[#aab2c0]">The vault is currently empty.</div>
        </div>
      )}
    </div>
  );
}
