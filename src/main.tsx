import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Application } from "./application";
import { RuntimeProvider } from "./core/runtime";
import "./styles.css";
import "./workspace.css";
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30000 },
    mutations: { retry: false },
  },
});
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <QueryClientProvider client={queryClient}>
        <RuntimeProvider>
          <Application />
        </RuntimeProvider>
      </QueryClientProvider>
    </HashRouter>
  </React.StrictMode>,
);
