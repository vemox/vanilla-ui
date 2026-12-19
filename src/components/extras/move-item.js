

/** @returns a copy of `list` with the element at `from` moved to `to` */
export function moveItem(list, from, to) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
