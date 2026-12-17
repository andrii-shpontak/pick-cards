export function groupNumber(value: string): string {
  if (/\s/.test(value)) return value.trim();
  return value.replace(/(.{4})(?=.)/g, '$1 ');
}
