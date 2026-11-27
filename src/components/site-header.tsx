import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export function SiteHeader() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await supabase.auth.signOut();
    queryClient.clear();
    await navigate({ to: "/" });
  }

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
        <Link to="/" className="min-w-0 truncate font-display text-2xl text-foreground">
          Sightline
        </Link>
        <nav className="flex shrink-0 items-center gap-1" aria-label="Account">
          {loading ? null : user ? (
            <>
              <Button asChild variant="ghost" className="h-10 px-3 text-base">
                <Link to="/prescriptions">My prescriptions</Link>
              </Button>
              <Button variant="outline" className="h-10 px-3 text-base" onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <Button asChild variant="outline" className="h-10 px-4 text-base">
              <Link to="/auth">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
