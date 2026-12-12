import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";

const rootElement: HTMLElement = document.getElementById("root") as HTMLElement;

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
