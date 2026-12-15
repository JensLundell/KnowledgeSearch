/* Makes the supplied services available to descendant components through React context. */

import type { JSX, ReactNode } from "react";
import type { IServices } from "./interfaces/services";
import { ServiceContext } from "./useServices";

type ServiceProviderProps = {
  services: IServices;
  children: ReactNode;
};

export function ServiceProvider({ services, children }: ServiceProviderProps): JSX.Element {
  return <ServiceContext.Provider value={services}>{children}</ServiceContext.Provider>;
}
