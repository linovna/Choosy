import { QueryClientProvider } from "@tanstack/react-query";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { useCallback, useEffect, useState } from "react";
import { RouterProvider, type createBrowserRouter } from "react-router";
import { toast, Toaster } from "sonner";
import { session } from "@choosy/shared/api";
import { onLanguage, useLanguage } from "@choosy/shared/i18n";
import "@/lib/device";
import { pagePattern } from "@/lib/page-pattern";
import { createQueryClient } from "@choosy/shared/queries";

interface AppProps {
  router: ReturnType<typeof createBrowserRouter>;
  /** The page answers from now on. */
  onReady?: () => void;
}

export function App({ router, onReady }: AppProps) {
  // While the landing page is drawn in advance, nothing is thrown away: the build would wait for that moment before it ends.
  const [client] = useState(() => createQueryClient(toast.error, typeof window === "undefined" ? Infinity : undefined));

  // Nothing of an account stays in memory for the next one.
  useEffect(
    () =>
      session.subscribe(() => {
        if (session.get() === null) client.clear();
      }),
    [client],
  );

  // The server says a few things itself, such as the feat of a skin.
  useEffect(() => onLanguage(() => void client.invalidateQueries()), [client]);
  const language = useLanguage();

  useEffect(() => onReady?.(), [onReady]);

  const withoutNames = useCallback((event: BeforeSendEvent) => ({ ...event, url: pagePattern(router.routes, event.url) }), [router]);

  return (
    <QueryClientProvider client={client}>
      {/* In another language, the page is drawn again, at the same address. */}
      <RouterProvider key={language} router={router} />
      <Toaster theme="dark" position="bottom-center" toastOptions={{ className: "!rounded-2xl !bg-popover !border-border !font-sans" }} />
      {import.meta.env.VITE_ON_VERCEL && (
        // The React version of the package does not read the settings Vercel gives to a Vite build: hand them over.
        <Analytics beforeSend={withoutNames} configString={import.meta.env.VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG} />
      )}
    </QueryClientProvider>
  );
}
