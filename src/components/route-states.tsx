import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-4xl">This page didn't load</h1>
      <p className="mt-3 text-muted-foreground">Something went wrong while loading your data.</p>
      <Button
        className="mt-6 h-12 px-6 text-base"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-4xl">Not found</h1>
      <p className="mt-3 text-muted-foreground">
        This item doesn't exist any more, or it belongs to another account.
      </p>
      <Button asChild className="mt-6 h-12 px-6 text-base">
        <Link to="/prescriptions">Back to my prescriptions</Link>
      </Button>
    </div>
  );
}

export function RoutePending() {
  return <p className="mx-auto max-w-xl px-4 py-16 text-center text-muted-foreground">Loading…</p>;
}
