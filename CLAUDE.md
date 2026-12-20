# WildTrack360: rules for anyone changing or reviewing this code

WildTrack360 keeps wildlife shelter records that a Victorian shelter must be able to show DEECA. Carers are often older and not technical. Reviewers (people, Claude, CodeRabbit) must check every pull request against these rules.

## Records must be right
- **Dates are Victorian.** Show and export dates in Melbourne time, day first (17/12/2026). Use `formatVicDate`, `formatVicDateTime` or `vicIsoDate` from `src/lib/vic-date.ts`. Never use `toLocaleDateString()`, `toLocaleString()` on a date, or `toISOString().split('T')[0]`: they follow the viewer's computer or UTC and can show US order or the wrong day.
- **Show the shelter's Animal ID (`orgAnimalId`), never the internal database id** (`animal.id`, e.g. `cmxsqvni...`). The internal id is only for links and keys.
- Never invent or default an animal's details (species, sex, age, dates, carer). If it isn't recorded, show it as blank.
- Any page, CSV or PDF that lists records must match the database: check IDs, names, dates and counts with real data before calling a change done.

## Access
- Carers see and change only what their role allows (`src/lib/rbac.ts`). Personal details of other carers stay hidden from carers.
- The organisation always comes from the signed-in session, never from the request body.

## Keep it simple
- Plain English on screen. No extra steps or admin for carers.
- Test changes (`npx tsc --noEmit`, `npx eslint src --quiet`, `TZ=UTC npx vitest run src/`, `npm run -s openapi:check`) and look at the changed page in a browser before merging.

`src/lib/display-rules.test.ts` fails the build if the date or ID rules above are broken.
