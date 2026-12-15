import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { AnalysisProvider } from "./state/AnalysisContext.tsx";
import "./styles.css";

const root = document.getElementById("app-root");
if (!root) {
    throw new Error("Missing app-root element");
}

createRoot(root).render(
    <StrictMode>
        <AnalysisProvider>
            <App />
        </AnalysisProvider>
    </StrictMode>,
);
