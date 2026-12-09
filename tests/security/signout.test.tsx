// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import "@/i18n";

const signOut = vi.fn(async () => ({ error: null }));

vi.mock("@/data/supabase", () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      getSession: async () => ({ data: { session: null } }),
      signOut,
    },
  },
}));

const { AuthProvider, useAuth } = await import("@/features/auth/AuthProvider");

afterEach(cleanup);

/** Queries still holding data (mounted observers may re-register empty, disabled queries). */
const cachedData = (client: QueryClient) =>
  client
    .getQueryCache()
    .getAll()
    .filter((query) => query.state.data !== undefined)
    .map((query) => query.queryKey);

describe("sign-out", () => {
  it("wipes every cached query, not only the report lists", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(["my-reports", "user-1"], [{ id: "r1" }]);
    queryClient.setQueryData(["report", "r1"], { id: "r1", description: "private" });
    queryClient.setQueryData(["signed-urls", ["reports/r1/a.webp"]], new Map([["a", "https://signed"]]));
    queryClient.setQueryData(["staff-map-reports"], [{ id: "r1", lat: 33.5, lng: -7.6 }]);
    queryClient.setQueryData(["mfa-status", "user-1"], { state: "ok" });

    let auth: ReturnType<typeof useAuth> | null = null;
    function Probe() {
      auth = useAuth();
      return null;
    }
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(auth).not.toBeNull());

    await act(async () => {
      await auth!.signOut();
    });

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(cachedData(queryClient)).toEqual([]);
  });

  it("still wipes the cache when the sign-out request fails", async () => {
    signOut.mockRejectedValueOnce(new Error("network"));
    const queryClient = new QueryClient();
    queryClient.setQueryData(["report", "r2"], { id: "r2" });
    let auth: ReturnType<typeof useAuth> | null = null;
    function Probe() {
      auth = useAuth();
      return null;
    }
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(auth).not.toBeNull());
    await act(async () => {
      await auth!.signOut().catch(() => undefined);
    });
    expect(cachedData(queryClient)).toEqual([]);
  });
});
