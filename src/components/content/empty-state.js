import { AppIcon } from "../../core/icons.js";
import { state } from "./content-shared.js";

/** Nothing to show yet. @param {{title: string, description?: string, action?: Node, headingLevel?: number, className?: string}} options */
export const EmptyState = (options) => state("empty-state", AppIcon({ name: "inbox" }), options);
