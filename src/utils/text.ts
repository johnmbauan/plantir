/** Returns the text with its first letter in upper case and the rest unchanged. */
export function capitalizeFirstLetter(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
