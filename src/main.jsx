import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { configurado, procesarEnlaceDeCorreo } from "./supabase";
import "./styles.css";

// En celular las tablas .stack se apilan; cada celda toma su etiqueta del encabezado
new MutationObserver(() => {
  for (const c of document.querySelectorAll(".stack td:not([data-l])")) {
    let i = 0, p = c;
    while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || "";
  }
}).observe(document.body, { childList: true, subtree: true });

const montar = () => createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
(configurado ? procesarEnlaceDeCorreo() : Promise.resolve()).catch(() => {}).finally(montar);
