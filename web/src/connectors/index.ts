import { entra } from "./entra";
import type { Connector, ProviderId } from "./types";

// Connectors that exist in code. Google, e-conomic, Dinero and Uniconta follow the same shape.
const connectors: Partial<Record<ProviderId, Connector>> = { entra };

export function getConnector(id: string): Connector | null {
  // Own keys only, so "constructor" or "__proto__" can never look like a connector.
  return Object.hasOwn(connectors, id) ? (connectors[id as ProviderId] ?? null) : null;
}
