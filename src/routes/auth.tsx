import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Sign in — Sightline";
const DESCRIPTION = "Sign in or create an account to save your prescriptions and device settings.";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const credentials = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);

  useEffect(() => {
    if (!loading && user) void navigate({ to: "/prescriptions", replace: true });
  }, [loading, user, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = credentials.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your details");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword(parsed.data);
        if (err) setError(err.message);
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          ...parsed.data,
          options: { emailRedirectTo: window.location.origin },
        });
        if (err) setError(err.message);
        else if (!data.session) setConfirmSent(true);
      }
    } finally {
      setBusy(false);
    }
  }

  if (confirmSent) {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-5xl">Check your email</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          We sent a confirmation link to {email}. Open it to finish creating your account, then sign
          in.
        </p>
        <Button
          variant="outline"
          className="mt-6 h-12 px-6 text-base"
          onClick={() => {
            setConfirmSent(false);
            setMode("signin");
          }}
        >
          Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-5xl">{mode === "signin" ? "Sign in" : "Create your account"}</h1>
      <p className="mt-3 text-muted-foreground">
        An account keeps your prescriptions and device settings so you can come back to them.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-base">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="h-12 text-base md:text-base"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-base">
            Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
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
          {busy ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>

      <div className="mt-6 space-y-3 text-base">
        {mode === "signin" ? (
          <>
            <p>
              <Link to="/forgot-password" className="text-primary underline underline-offset-4">
                Forgot your password?
              </Link>
            </p>
            <p>
              New here?{" "}
              <Button
                variant="link"
                type="button"
                className="cursor-pointer text-primary underline underline-offset-4"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
              >
                Create an account
              </Button>
            </p>
          </>
        ) : (
          <p>
            Already have an account?{" "}
            <Button
              variant="link"
              type="button"
              className="cursor-pointer text-primary underline underline-offset-4"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
            >
              Sign in
            </Button>
          </p>
        )}
      </div>
    </div>
  );
}
