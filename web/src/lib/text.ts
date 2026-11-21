// Small text helpers shared by components.

/** "Sofie Madsen" -> "SM". For avatars without a picture. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
