import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { AuthProvider } from "./context/AuthContext";
import { HistoryRouter } from "./router/HistoryRouter";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HistoryRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HistoryRouter>
  </React.StrictMode>
);
