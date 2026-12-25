import "@fontsource-variable/figtree/index.css";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { registerOffline } from "./lib/install";

registerOffline();

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
