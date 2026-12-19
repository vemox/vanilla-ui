import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { Popover } from "../overlays/popover.js";

/**
 * Asks "are you sure?" next to the button that was pressed. Focus starts on Cancel.
 * @param {{ trigger: HTMLElement, message: string, confirmLabel?: string, cancelLabel?: string, destructive?: boolean, onConfirm?: () => void, onCancel?: () => void }} options
 */
export function ConfirmPopover({ trigger, message, confirmLabel = msg("Confirm"), cancelLabel = msg("Cancel"), destructive = false, onConfirm, onCancel } = {}) {
  assertProp(trigger instanceof HTMLElement, "ConfirmPopover needs a `trigger` element");
  assertProp(message, "ConfirmPopover needs a `message`");
  const disposer = new Disposer();
  let decided = false;
  const answer = (ok) => { decided = true; popover.close(); (ok ? onConfirm : onCancel)?.(); trigger.focus(); };
  const cancel = Button({ label: cancelLabel, variant: "outline", size: "sm", onClick: () => answer(false) });
  const confirm = Button({ label: confirmLabel, variant: destructive ? "destructive" : "primary", size: "sm", onClick: () => answer(true) });
  const popover = Popover({ trigger, label: message, content: h("div", { class: "vui-confirm" }, h("p", {}, message), h("div", { class: "vui-row" }, cancel, confirm)),
    onOpenChange: (open) => { if (open) { decided = false; queueMicrotask(() => cancel.focus()); } else if (!decided) onCancel?.(); } });
  disposer.add(() => { popover.destroy(); cancel.destroy(); confirm.destroy(); });
  return defineComponent(h("span", { class: "vui-inline-action" }, popover), "confirm-popover", disposer, { open: popover.open, close: popover.close, isOpen: popover.isOpen });
}
