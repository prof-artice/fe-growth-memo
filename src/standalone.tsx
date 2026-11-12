import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GrowthMemo } from "@/components/growth-memo";
import "@/styles.css";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <GrowthMemo />
    </StrictMode>,
  );
}
