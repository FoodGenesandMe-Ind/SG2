/** Names compare without case, and surrounding spaces do not count. */
export function sameName(left: string, right: string) {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

/** True when another name in the list matches. `except` is the name being renamed. */
export function nameTaken(name: string, taken: string[], except?: string) {
  const needle = name.trim();
  if (!needle) return false;
  return taken.some((item) => sameName(item, needle) && !(except && sameName(item, except)));
}

export function blankName(name: string) {
  return !name.trim();
}
