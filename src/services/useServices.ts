/* Reads the current service set from React context and rejects use outside a provider. */

import { createContext, useContext, type Context } from "react";
import type { IServices } from "./interfaces/services";

export const ServiceContext: Context<IServices | null> = createContext<IServices | null>(null);

export function useServices(): IServices {
  const services: IServices | null = useContext(ServiceContext);
  if (!services) throw new Error("useServices must be used within a ServiceProvider.");
  return services;
}
