import "server-only";
import { isOpen, type Connector } from "@/config/connectors";
import { appReady } from "./apps";
import { setup } from "./env";
import { mcpReady } from "./mcp";

/** A connected service this deployment can offer: its app is registered, and it's switched on. Admins can try it before it is. */
export const canConnect = (c: Connector, admin: boolean) => (c.kind === "google" ? setup().google : !c.register || ((isOpen(c) || admin) && (c.kind === "oauth" ? appReady(c.id) : mcpReady(c.id))));
