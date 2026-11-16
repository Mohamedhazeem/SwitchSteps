// Tiny class-join helper — keeps component variants readable without a
// heavyweight class-names dependency.
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
