"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/client";

export type AuthProfile = {
  id: string;
  org_id: string;
  name: string;
  email: string;
  role: "admin" | "consultant" | "viewer";
};

export type DbProject = {
  id: string;
  org_id: string;
  name: string;
  code: string | null;
  employer: string | null;
  consultant: string | null;
  contractor: string | null;
  scope: string | null;
  contract_value: number | null;
  budget: number | null;
  start_date: string | null;
  end_date: string | null;
};

type ProjectCtxValue = {
  user: AuthProfile | null;
  loading: boolean;
  projects: DbProject[];
  activeProjectId: string | null;
  setActiveProjectId: (id: string) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const ProjectCtx = createContext<ProjectCtxValue>({
  user: null,
  loading: true,
  projects: [],
  activeProjectId: null,
  setActiveProjectId: () => {},
  refresh: async () => {},
  signOut: async () => {},
});

export function useProject() {
  return useContext(ProjectCtx);
}

const STORAGE_KEY = "sitetrack_active_project_id";

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthProfile | null>(null);
  const [projects, setProjects] = useState<DbProject[]>([]);
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const setActiveProjectId = useCallback((id: string) => {
    setActiveProjectIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!hasSupabaseConfig()) {
      setLoading(false);
      return;
    }
    try {
      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        setUser(null);
        setProjects([]);
        setActiveProjectIdState(null);
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("users")
        .select("id, org_id, name, email, role")
        .eq("id", authUser.id)
        .single();

      if (profile) {
        setUser(profile as AuthProfile);
      }

      const res = await fetch("/api/projects", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { projects: DbProject[] };
        setProjects(json.projects ?? []);
        const saved = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
        const validSaved = json.projects.find((p) => p.id === saved);
        if (validSaved) {
          setActiveProjectIdState(validSaved.id);
        } else if (json.projects[0]) {
          setActiveProjectIdState(json.projects[0].id);
        }
      }
    } catch {
      // Keep graceful fallback when offline or unconfigured
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hasSupabaseConfig()) {
      setLoading(false);
      return;
    }
    let active = true;
    const supabase = createClient();
    const run = async () => {
      if (!active) return;
      await refresh();
    };
    void run();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      if (active) void refresh();
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [refresh]);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProjects([]);
    setActiveProjectIdState(null);
  }, []);

  return (
    <ProjectCtx.Provider
      value={{
        user,
        loading,
        projects,
        activeProjectId,
        setActiveProjectId,
        refresh,
        signOut,
      }}
    >
      {children}
    </ProjectCtx.Provider>
  );
}
