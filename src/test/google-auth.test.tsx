import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { oauth, navigate } = vi.hoisted(() => ({ oauth: vi.fn(), navigate: vi.fn() }));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth: oauth } } }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

import { Route } from "@/routes/auth";

function renderAuth() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Auth page component is missing");
  render(createElement(Component));
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("Google authentication", () => {
  it("starts Google signup with a public same-origin callback, without navigating before session hydration", async () => {
    oauth.mockResolvedValue({ redirected: true });
    renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign up with Google" }));
    await waitFor(() =>
      expect(oauth).toHaveBeenCalledWith("google", { redirect_uri: window.location.origin }),
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it("allows retry after a rejected Google request without navigating", async () => {
    oauth.mockRejectedValueOnce(new Error("Connection failed"));
    oauth.mockResolvedValueOnce({ redirected: true });
    renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
    await waitFor(() => expect(oauth).toHaveBeenCalledTimes(2));
    expect(navigate).not.toHaveBeenCalled();
  });
});
