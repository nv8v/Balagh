import { useRouteError } from "react-router";
import { ErrorState } from "@/shared/ui/States";

export function RouteError() {
  const error = useRouteError();
  return (
    <div className="container-page max-w-xl py-16">
      <ErrorState error={error} onRetry={() => window.location.reload()} />
    </div>
  );
}
