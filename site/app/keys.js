const DEMOS_WITH_KEYS = ["command-palette", "shortcut-hint", "hotkey"].map((name) => `.dk-content [data-vui="${name}"]`).join(", ");

function belongsToDemo(event) {
  if (event.defaultPrevented) return true;
  const plainLetter = /^[a-z]$/i.test(event.key) && !event.ctrlKey && !event.metaKey;
  if (plainLetter) return Boolean(event.target.closest?.("[data-vui]"));
  return Boolean(document.querySelector(DEMOS_WITH_KEYS));
}

export function leaveKeysToDemos(start) {
  const add = document.addEventListener;
  document.addEventListener = (type, run, options) => {
    const guarded = type === "keydown" ? (event) => { if (!belongsToDemo(event)) run(event); } : run;
    add.call(document, type, guarded, options);
  };
  try { return start(); } finally { delete document.addEventListener; }
}
