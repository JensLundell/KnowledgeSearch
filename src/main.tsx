/* Creates the shared services and mounts the React app inside their provider. */

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import type { IServices } from "./services/interfaces/services";
import { createServices } from "./services/serviceFactory";
import { ServiceProvider } from "./services/ServiceProvider";

function createApplication(): React.JSX.Element {
  let services: IServices;
  try {
    services = createServices();
  } catch (error: unknown) {
    return (
      <main className="workspace">
        <p role="alert">{error instanceof Error ? error.message : "Search configuration unavailable."}</p>
        <a href="?apiMode=local">Use local articles</a>
      </main>
    );
  }
  return (
    <ServiceProvider services={services}>
      <App />
    </ServiceProvider>
  );
}

const rootElement: HTMLElement = document.getElementById("root") as HTMLElement;

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>{createApplication()}</React.StrictMode>
);
