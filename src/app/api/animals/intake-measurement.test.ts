import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ create: vi.fn(), growth: vi.fn(), audit: vi.fn(), tx: vi.fn() }));
vi.mock('@/lib/clerk-server', () => ({ auth: async () => ({ userId: 'u', orgId: 'o' }) }));
vi.mock('@/lib/rbac', () => ({ getUserRole: async () => 'ADMIN', getAuthorisedSpecies: vi.fn(), hasPermission: () => true }));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: m.tx } }));
vi.mock('@/lib/database', () => ({ createAnimal: m.create }));
vi.mock('@/lib/audit', () => ({ logAudit: m.audit }));
vi.mock('@/lib/animalId/generate', () => ({ commitAnimalId: async () => 'ORG-1' }));

import { AnimalSchema } from './openapi';
import { POST } from './route';

// Every column present, so the response contract is checked for real.
const saved = {
  ...Object.fromEntries(Object.keys(AnimalSchema.shape).map((k) => [k, null])),
  id: 'a1', name: 'Test', species: 'Grey-headed Flying-fox', status: 'IN_CARE', interOrgTransferReceived: false,
  dateFound: new Date(0), createdAt: new Date(0), updatedAt: new Date(0), clerkUserId: 'u', clerkOrganizationId: 'o',
};

const base = { name: 'Test', species: 'Grey-headed Flying-fox', status: 'IN_CARE', dateFound: '2026-01-01T00:00:00Z' };
const post = (body: object) =>
  POST(new Request('http://t.localhost/api/animals', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...base, ...body }),
  }), undefined as never);

beforeEach(() => {
  vi.clearAllMocks();
  m.tx.mockImplementation((fn: (tx: unknown) => unknown) => fn({ growthMeasurement: { create: m.growth } }));
  m.create.mockResolvedValue(saved);
  m.growth.mockResolvedValue({ id: 'g1' });
});

describe('intake measurement', () => {
  for (const auto of [true, false]) {
    it(`saves weight and both forearms with the animal (auto ID: ${auto})`, async () => {
      await post({ _autoGenerateOrgAnimalId: auto, intakeMeasurement: { measuredOn: '2026-01-02', weightGrams: 65.5, leftForearmMm: 71, rightForearmMm: 70 } });
      expect(m.tx).toHaveBeenCalledTimes(1);
      expect(m.growth.mock.calls[0][0].data).toMatchObject({
        animalId: 'a1', date: new Date('2026-01-02T02:00:00Z'), weightGrams: 65.5,
        armLengthMm: 70, leftForearmMm: 71, rightForearmMm: 70, clerkOrganizationId: 'o',
      });
      expect(m.create.mock.calls[0][0]).not.toHaveProperty('intakeMeasurement');
    });
  }
  it('accepts the left forearm alone', async () => {
    await post({ intakeMeasurement: { measuredOn: '2026-01-02', leftForearmMm: 71 } });
    expect(m.growth.mock.calls[0][0].data).toMatchObject({ armLengthMm: 71, leftForearmMm: 71, rightForearmMm: null, weightGrams: null });
  });
  it('creates no weigh-in when nothing was measured', async () => {
    await post({});
    expect(m.create).toHaveBeenCalledTimes(1);
    expect(m.growth).not.toHaveBeenCalled();
  });
  it.each([
    { measuredOn: '2999-01-01', weightGrams: 65 },
    { measuredOn: '2026-01-02' },
    { measuredOn: '2026-01-02', rightForearmMm: -4 },
  ])('refuses %o and saves nothing', async (intakeMeasurement) => {
    expect((await post({ intakeMeasurement })).status).toBe(400);
    expect(m.create).not.toHaveBeenCalled();
  });
});
