import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
const AuthContext = createContext<{ user: User | null; loading: boolean }>({
  user: null,
  loading: true,
});
/** One subscriber, shared by the header and account pages. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    let alive = true;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      setUser(session?.user ?? null);
      setLoading(false);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        queueMicrotask(() => {
          if (!alive) return;
          if (event === "SIGNED_OUT") queryClient.clear();
          else void queryClient.invalidateQueries();
          void router.invalidate();
        });
      }
    });
    void supabase.auth
      .getUser()
      .then(({ data: s }) => {
        if (alive) {
          setUser(s.user);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) {
          setUser(null);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [router, queryClient]);
  return createElement(AuthContext.Provider, { value: { user, loading } }, children);
}
export function useAuth() {
  return useContext(AuthContext);
}
