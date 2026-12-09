
import type { ComponentType } from "react";
import { createBrowserRouter } from "react-router";
import { RequireAdmin, RequireAuth, RequireBackend, RequireStaff } from "./guards";
import { RootLayout } from "./layout/RootLayout";
import { RouteError } from "./RouteError";

/** Code-splits each page into its own chunk. */
function page(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default });
}

export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      errorElement: <RouteError />,
      children: [
        {
          index: true,
          lazy: page(() => import("@/features/landing/LandingPage")),
        },
        {
          path: "privacy",
          lazy: page(() => import("@/features/legal/PrivacyPage")),
        },
        {
          path: "terms",
          lazy: page(() => import("@/features/legal/TermsPage")),
        },
        {
          path: "contact",
          lazy: page(() => import("@/features/legal/ContactPage")),
        },
        {
          path: "faq",
          lazy: page(() => import("@/features/help/FaqPage")),
        },
        {
          path: "settings",
          lazy: page(() => import("@/features/settings/SettingsPage")),
        },
        {
          element: <RequireBackend />,
          children: [
            {
              path: "map",
              lazy: page(() => import("@/features/public-map/PublicMapPage")),
            },
            {
              path: "unsubscribe",
              lazy: page(() => import("@/features/settings/UnsubscribePage")),
            },
            {
              path: "auth/sign-in",
              lazy: page(() => import("@/features/auth/SignInPage")),
            },
            {
              path: "auth/callback",
              lazy: page(() => import("@/features/auth/AuthCallbackPage")),
            },
            {
              path: "auth/reset-password",
              lazy: page(() => import("@/features/auth/ResetPasswordPage")),
            },
            {
              element: <RequireAuth />,
              children: [
                {
                  path: "report",
                  lazy: page(() => import("@/features/report-submit/SubmitReportPage")),
                },
                {
                  path: "my-reports",
                  lazy: page(() => import("@/features/my-reports/MyReportsPage")),
                },
                {
                  path: "my-reports/:id",
                  lazy: page(() => import("@/features/my-reports/ReportDetailPage")),
                },
              ],
            },
            {
              path: "admin",
              element: <RequireStaff />,
              children: [
                {
                  index: true,
                  lazy: page(() => import("@/features/admin/AdminStatsPage")),
                },
                {
                  path: "reports",
                  lazy: page(() => import("@/features/admin/AdminReportsPage")),
                },
                {
                  path: "reports/:id",
                  lazy: page(() => import("@/features/admin/AdminReportDetailPage")),
                },
                {
                  element: <RequireAdmin />,
                  children: [
                    {
                      path: "users",
                      lazy: page(() => import("@/features/admin/AdminUsersPage")),
                    },
                    {
                      path: "reference",
                      lazy: page(() => import("@/features/admin/AdminReferencePage")),
                    },
                  ],
                },
              ],
            },
          ],
        },
        ...(import.meta.env.DEV
          ? [
              {
                path: "dev/design-system",
                lazy: page(() => import("@/features/dev/DesignSystemPage")),
              },
            ]
          : []),
        {
          path: "*",
          lazy: page(() => import("./NotFoundPage")),
        },
      ],
    },
  ],
  {
    basename: import.meta.env.BASE_URL.replace(/\/$/, ""),
  },
);
