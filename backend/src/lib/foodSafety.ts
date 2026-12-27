/** Normalize common dataset/profile spellings before comparing allergen names. */
export function normalizeAllergen(value: string): string {
  const normalized = String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");

  const aliases: Record<string, string> = {
    peanuts: "peanut",
    peanut: "peanut",
    groundnuts: "peanut",
    groundnut: "peanut",
    tree_nuts: "tree_nut",
    tree_nut: "tree_nut",
    milk: "dairy",
    dairy: "dairy",
    wheat: "gluten",
    gluten: "gluten"
  };

  return aliases[normalized] || normalized;
}

export function findBlockedAllergens(userAllergens: string[] = [], dishAllergens: string[] = []): string[] {
  const dishSet = new Set(dishAllergens.map(normalizeAllergen));
  return [...new Set(userAllergens.map(normalizeAllergen).filter((item) => item && dishSet.has(item)))];
}
