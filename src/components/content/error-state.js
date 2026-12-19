import { AppIcon } from "../../core/icons.js";
import { state } from "./content-shared.js";

/** Something failed; announced as an alert. @param {{title: string, description?: string, action?: Node, headingLevel?: number, className?: string}} options */
export const ErrorState = (options) => state("error-state", AppIcon({ name: "warning" }), options);
