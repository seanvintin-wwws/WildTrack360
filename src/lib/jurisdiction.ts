/** Cleans up a stored jurisdiction the same way as the browser: ' vic ' -> 'VIC'. */
export function normalizeJurisdiction(value: unknown): string | undefined {
  const v = value == null ? '' : String(value).trim().toUpperCase();
  return v || undefined;
}
