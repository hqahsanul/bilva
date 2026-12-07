import type { Connector } from "../types.js";
import { tier0Connectors } from "./tier0.js";
import { buildThirdPartyConnectors } from "./thirdParty.js";

/** All registered connectors (Tier 0 free + Tier 1 3rd-party). */
export function allConnectors(): Connector[] {
  return [...tier0Connectors, ...buildThirdPartyConnectors()];
}

export { tier0Connectors } from "./tier0.js";
export { buildThirdPartyConnectors } from "./thirdParty.js";
