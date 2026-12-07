import React from "react";
import { createRoot } from "react-dom/client";
import { DateNicePage } from "./DateNicePage";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Élément #root introuvable pour monter DateNicePage.");
}

createRoot(container).render(
  <React.StrictMode>
    <DateNicePage
      onExit={() => window.location.assign(import.meta.env.BASE_URL || "/")}
      exitLabel="Retour à l'accueil"
    />
  </React.StrictMode>
);
