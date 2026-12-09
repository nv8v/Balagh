import { lazy, Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { supabase } from "@/data/supabase";
import { useAuth } from "@/features/auth/AuthProvider";
import { LoadingState } from "@/shared/ui/States";
import { SetupRequired } from "./SetupRequired";

const StaffMfaGate = lazy(() => import("@/features/auth/StaffMfaGate").then((module) => ({ default: module.StaffMfaGate })));

export function RequireBackend() {
  return supabase ? <Outlet /> : <SetupRequired />;
}

export function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState />;
  if (!session) return <Navigate to="/auth/sign-in" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** Inside RequireStaff. UX only: every admin function checks is_admin() in the database. */
export function RequireAdmin() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/admin" replace />;
}

/** UX guard only: the database enforces staff permissions through RLS and function checks. */
export function RequireStaff() {
  const { session, loading, profileLoading, isStaff } = useAuth();
  const location = useLocation();
  if (loading || profileLoading) return <LoadingState />;
  if (!session) return <Navigate to="/auth/sign-in" replace state={{ from: location.pathname }} />;
  if (!isStaff) return <Navigate to="/" replace />;
  return (
    <Suspense fallback={<LoadingState />}>
      <StaffMfaGate>
        <Outlet />
      </StaffMfaGate>
    </Suspense>
  );
}
