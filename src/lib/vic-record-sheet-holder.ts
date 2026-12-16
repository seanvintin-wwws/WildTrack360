/**
 * Whose name goes on DEECA's Wildlife Shelter Record Sheet, per organisation.
 * A shelter authorisation can be issued to a person, not the association, so
 * this is kept apart from the registered name used on receipts and public
 * pages. Organisations not listed here use their registered name.
 */
const RECORD_SHEET_HOLDERS: Record<string, string> = {
  // Wings and Whiskers: authorisation 15528618 is held by Sean Vintin.
  org_3IdDKEYqHvK1KQYJVkVn2tZWS7H: 'Sean Vintin',
};

export function recordSheetHolder(
  clerkOrganisationId: string,
  legalName: string | null | undefined
): string | null | undefined {
  return RECORD_SHEET_HOLDERS[clerkOrganisationId] ?? legalName;
}
