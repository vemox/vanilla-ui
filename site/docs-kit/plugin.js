let current = null;

export const getPlugin = () => current;
export function setPlugin(plugin) { current = plugin ?? null; }
