import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "@/router";
import { Route as root } from "@/routes/__root";
import "@/styles.css";

// index.html supplies the document, so the root route draws only the page itself.
Object.assign(root.options, { shellComponent: undefined });
createRoot(document.getElementById("app")!).render(<RouterProvider router={getRouter()} />);
