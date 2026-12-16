import { QueryClientProvider } from "@tanstack/react-query";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { useCallback, useEffect, useState } from "react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { createRoutes } from "@/app-routes";
import { session } from "@/lib/api";
import { pagePattern } from "@/lib/page-pattern";
import { createQueryClient } from "@/lib/queries";

export function App() {
  const [client] = useState(createQueryClient);
  const [router] = useState(() => createBrowserRouter(createRoutes()));

  // Nothing of an account stays in memory for the next one.
  useEffect(
    () =>
      session.subscribe(() => {
        if (session.get() === null) client.clear();
      }),
    [client],
  );

  const withoutNames = useCallback((event: BeforeSendEvent) => ({ ...event, url: pagePattern(router.routes, event.url) }), [router]);

  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster theme="dark" position="bottom-center" toastOptions={{ className: "!rounded-2xl !bg-popover !border-border !font-sans" }} />
      {import.meta.env.VITE_ON_VERCEL && (
        // The React version of the package does not read the settings Vercel gives to a Vite build: hand them over.
        <Analytics beforeSend={withoutNames} configString={import.meta.env.VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG} />
      )}
    </QueryClientProvider>
  );
}
