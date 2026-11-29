import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { applyTheme, getInitialTheme } from "./lib/theme";
import "./styles/controls.css";
import "./styles/modal.css";
import "./styles/global.css";
import "./styles/puzzle.css";
import "./styles/theme.css";
import "./styles/celebration.css";
import "./styles/improvements.css";
import "./styles/hub.css";
import "./styles/daily.css";

applyTheme(getInitialTheme());
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
