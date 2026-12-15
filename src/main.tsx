/* Creates the shared services and mounts the React app inside their provider. */

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import type { IServices } from "./services/interfaces/services";
import { createServices } from "./services/serviceFactory";
import { ServiceProvider } from "./services/ServiceProvider";

const services: IServices = createServices();

const rootElement: HTMLElement = document.getElementById("root") as HTMLElement;

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ServiceProvider services={services}>
      <App />
    </ServiceProvider>
  </React.StrictMode>
);
