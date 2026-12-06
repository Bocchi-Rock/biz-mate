import * as React from "react";
import * as ReactDOM from "react-dom/client";
import "./index.css";
import { App } from "./App";

// Disable the default Edge/WebView2 browser context menu outside editable text fields.
document.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  ) {
    return;
  }
  event.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
