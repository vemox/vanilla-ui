import { AppIcon } from "../../core/icons.js";
import { state } from "./content-shared.js";

/** A task finished. @param {{title: string, description?: string, action?: Node, headingLevel?: number, className?: string}} options */
export const SuccessState = (options) => state("success-state", AppIcon({ name: "check" }), options);
