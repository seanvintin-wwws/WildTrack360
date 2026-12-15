import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockAuth, mockRole, mockFindMany, mockCanRecord, mockSave } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockRole: vi.fn(),
  mockFindMany: vi.fn(),
  mockCanRecord: vi.fn(),
  mockSave: vi.fn(),
}));
vi.mock('@/lib/clerk-server', () => ({ auth: mockAuth }));
vi.mock('@/lib/rbac', () => ({ getUserRole: mockRole }));
vi.mock('@/lib/prisma', () => ({ prisma: { animal: { findMany: mockFindMany } } }));
vi.mock('@/lib/weigh-in-server', () => ({ canRecordFor: mockCanRecord, saveWeighIns: mockSave }));

import { POST } from './route';

const post = (body: unknown) =>
  POST(
    new Request('http://t.localhost/api/weigh-ins', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  );
const date = '2026-01-01T00:00:00.000Z';
const entry = { animalId: 'a1', weightGrams: 190, armLengthMm: 112 };

describe('POST /api/weigh-ins', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: 'u1', orgId: 'o1' });
    mockRole.mockResolvedValue('CARER');
    mockFindMany.mockResolvedValue([{ id: 'a1', species: 'Bat', carerId: 'u1' }]);
    mockCanRecord.mockResolvedValue(true);
    mockSave.mockResolvedValue({ saved: 1, alreadySaved: 0 });
  });

  it('saves a round', async () => {
    const res = await post({ date, entries: [entry] });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ saved: 1, alreadySaved: 0 });
    expect(mockFindMany.mock.calls[0][0].where).toEqual({ id: { in: ['a1'] }, clerkOrganizationId: 'o1' });
  });

  it.each([
    ['signed out', () => mockAuth.mockResolvedValue({ userId: null, orgId: null }), [entry], 401],
    ['someone else’s animal', () => mockCanRecord.mockResolvedValue(false), [entry], 403],
    ['an animal in another shelter', () => mockFindMany.mockResolvedValue([]), [entry], 404],
    ['nothing measured', () => {}, [{ animalId: 'a1' }], 400],
    ['a negative weight', () => {}, [{ ...entry, weightGrams: -1 }], 400],
    ['the same animal twice', () => {}, [entry, entry], 400],
  ])('refuses %s without saving anything', async (_name, arrange, entries, status) => {
    arrange();
    const res = await post({ date, entries });
    expect(res.status).toBe(status);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('refuses a future date', async () => {
    const res = await post({ date: new Date(Date.now() + 86400000).toISOString(), entries: [entry] });
    expect(res.status).toBe(400);
  });
});
