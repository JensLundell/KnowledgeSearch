/* Renders a component with Mantine and the service instances supplied by the test. */

import { MantineProvider } from "@mantine/core";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import type { IServices } from "../services/interfaces/services";
import { ServiceProvider } from "../services/ServiceProvider";

export function renderWithServices(component: ReactElement, services: IServices): void {
  render(
    <MantineProvider env="test">
      <ServiceProvider services={services}>{component}</ServiceProvider>
    </MantineProvider>,
  );
}
