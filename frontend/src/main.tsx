import { StrictMode } from "react";

import {
  createRoot,
} from "react-dom/client";

import ErrorBoundary from "./components/ErrorBoundary";

import App from "./App.tsx";

import "./index.css";

// ==========================================
// APPLICATION ROOT
// ==========================================

const rootElement =
  document.getElementById("root");

if (!rootElement) {

  throw new Error(
    "Application root element was not found."
  );
}

// ==========================================
// RENDER APPLICATION
// ==========================================

createRoot(rootElement).render(

  <StrictMode>

    <ErrorBoundary>

      <App />

    </ErrorBoundary>

  </StrictMode>
);