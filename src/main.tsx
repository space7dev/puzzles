import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { applyTheme, getInitialTheme } from "./lib/theme";
import { setUpApp } from "./lib/pwa";
// The fonts ship with the app, so it looks the same everywhere, offline too.
import "@fontsource-variable/manrope/wght.css";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "./styles/controls.css";
import "./styles/modal.css";
import "./styles/global.css";
import "./styles/puzzle.css";
import "./styles/theme.css";
import "./styles/celebration.css";
import "./styles/improvements.css";
import "./styles/hub.css";
import "./styles/daily.css";
import "./styles/fit.css";
import "./styles/home.css";
import "./styles/midnight.css";
import "./styles/pages.css";
import "./styles/garden3d.css";
import "./styles/growing.css";

applyTheme(getInitialTheme());
setUpApp();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
