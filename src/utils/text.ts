/** Returns the text with its first letter in upper case and the rest unchanged. */
export function capitalizeFirstLetter(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Joins names into one phrase, such as "Brin, Peek and Chime", using the given word for "and". */
export function joinNamesAsList(names: string[], andWord: string): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} ${andWord} ${names[names.length - 1]}`;
}
