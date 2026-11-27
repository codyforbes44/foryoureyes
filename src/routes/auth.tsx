import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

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
  const [googleBusy, setGoogleBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);

  useEffect(() => {
    if (!loading && user) void navigate({ to: "/prescriptions", replace: true });
  }, [loading, user, navigate]);

  async function signInWithGoogle() {
    setError(null);
    setGoogleBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) setError(result.error.message);
      // The shared AuthProvider navigates only after a session is available.
      if (result.redirected) return;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
    } finally {
      setGoogleBusy(false);
    }
  }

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

      <Button
        type="button"
        variant="outline"
        className="google-auth-button mt-8 h-12 w-full gap-2.5 px-3 text-sm leading-5 [&_svg]:size-[18px]"
        disabled={busy || googleBusy}
        onClick={signInWithGoogle}
      >
        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
          />
        </svg>
        {googleBusy
          ? "Connecting…"
          : mode === "signup"
            ? "Sign up with Google"
            : "Sign in with Google"}
      </Button>

      <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        <span>or</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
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
        <Button type="submit" disabled={busy || googleBusy} className="h-12 w-full text-base">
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
