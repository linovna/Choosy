import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { createRoutes } from "@/app-routes";
import { session } from "@/lib/api";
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

  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster theme="dark" position="bottom-center" toastOptions={{ className: "!rounded-2xl !bg-popover !border-border !font-sans" }} />
    </QueryClientProvider>
  );
}
