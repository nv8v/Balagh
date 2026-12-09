import { useEffect } from "react";
import { isRouteErrorResponse, useRouteError } from "react-router";
import { reportError } from "@/observability/errorTracking";
import { ErrorState } from "@/shared/ui/States";

export function RouteError() {
  const error = useRouteError();
  useEffect(() => {
    if (!isRouteErrorResponse(error)) reportError(error);
  }, [error]);
  return (
    <div className="container-page max-w-xl py-16">
      <ErrorState error={error} onRetry={() => window.location.reload()} />
    </div>
  );
}
