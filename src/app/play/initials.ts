/** "Ann Lee" -> "AL", "cher" -> "C", "Mary Jane Smith" -> "MS". At most two letters. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = [...words[0]!][0] ?? "";
  const last = words.length > 1 ? ([...words[words.length - 1]!][0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

/** Case-insensitive name filter for the partner list. */
export function filterByName<T extends { name: string }>(list: readonly T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  return needle ? list.filter((p) => p.name.toLowerCase().includes(needle)) : [...list];
}
