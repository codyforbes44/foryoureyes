import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Choose a new password — Sightline";
const DESCRIPTION = "Set a new password for your Sightline account.";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (fromLink && session)) setReady("yes");
    });
    const timer = window.setTimeout(() => setReady((r) => (r === "checking" ? "no" : r)), 10000);
    void supabase.auth.getSession().then(({ data: s }) => {
      setReady((r) =>
        r === "yes" ? r : s.session && fromLink ? "yes" : fromLink ? "checking" : "no",
      );
    });
    return () => {
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8 || password.length > 72) {
      setError("Use between 8 and 72 characters");
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    toast.success("Password updated");
    await navigate({ to: "/prescriptions" });
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-5xl">Choose a new password</h1>
      {ready === "checking" ? (
        <p className="mt-4 text-muted-foreground">Checking your link…</p>
      ) : ready === "no" ? (
        <>
          <p className="mt-4 text-lg text-muted-foreground">
            Open this page from the link in your password reset email.
          </p>
          <p className="mt-6">
            <Link to="/forgot-password" className="text-primary underline underline-offset-4">
              Send me a new link
            </Link>
          </p>
        </>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
          <div className="space-y-2">
            <Label htmlFor="password" className="text-base">
              New password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              className="h-12 text-base md:text-base"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" disabled={busy} className="h-12 w-full text-base">
            {busy ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </div>
  );
}
