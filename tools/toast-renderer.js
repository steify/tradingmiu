import { createElement } from "react";
import { createRoot } from "react-dom/client";
import toast, { Toaster } from "react-hot-toast";

/* tema escuro do app (antes o aviso aparecia branco sobre o app escuro) */
createRoot(document.getElementById("toasts")).render(createElement(Toaster, { toastOptions: { duration: 6000, style: { background: "#1e222d", color: "#d1d4dc", border: "1px solid #2a2e39", fontSize: "13px", maxWidth: "420px" } } }));
window.tradingMiuToast = (title, body) => toast([title, body].filter(Boolean).join(" — "));
