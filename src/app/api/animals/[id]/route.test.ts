import { describe, it, expect, beforeEach, vi } from 'vitest';

const {
  mockAuth,
  mockGetUserRole,
  mockCanAccessAnimal,
  mockHasPermission,
  mockFindFirst,
  mockUpdateAnimal,
  mockDeleteAnimal,
  mockLogAudit,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetUserRole: vi.fn(),
  mockCanAccessAnimal: vi.fn(),
  mockHasPermission: vi.fn(),
  mockFindFirst: vi.fn(),
  mockUpdateAnimal: vi.fn(),
  mockDeleteAnimal: vi.fn(),
  mockLogAudit: vi.fn(),
}));

vi.mock('@/lib/clerk-server', () => ({ auth: mockAuth }));
vi.mock('@/lib/rbac', () => ({
  getUserRole: mockGetUserRole,
  canAccessAnimal: mockCanAccessAnimal,
  hasPermission: mockHasPermission,
}));
vi.mock('@/lib/prisma', () => ({ prisma: { animal: { findFirst: mockFindFirst } } }));
vi.mock('@/lib/database', () => ({ updateAnimal: mockUpdateAnimal, deleteAnimal: mockDeleteAnimal }));
vi.mock('@/lib/audit', () => ({ logAudit: mockLogAudit }));

import { Prisma } from '@prisma/client';
import { PATCH, DELETE } from './route';

const D = new Date('2026-01-01T00:00:00.000Z');
const animal = {
  id: 'animal-1', name: 'Joey', species: 'Eastern Grey Kangaroo', sex: null, ageClass: null, age: null,
  dateOfBirth: null, status: 'IN_CARE', dateFound: D, dateReleased: null, outcomeDate: null, outcome: null,
  photo: null, notes: null, rescueLocation: null, rescueCoordinates: null, rescueAddress: null,
  rescueSuburb: null, rescuePostcode: null, releaseLocation: null, releaseCoordinates: null, releaseNotes: null,
  releaseAddress: null, releaseSuburb: null, releasePostcode: null, encounterType: null, initialWeightGrams: null,
  weightUnit: 'g', animalCondition: null, pouchCondition: null, fate: null, tagBandColourNumber: null,
  microchipNumber: null, lifeStage: null, dateAdmitted: null, orgAnimalId: 'ORG-2026-0001', outcomeReason: null,
  sourceOrgAnimalId: null, interOrgTransferReceived: false, vicAgeCode: null, vicInjuryCode: null,
  vicCauseCode: null, vicFateCode: null, vicFoundRef: null, deecaNotifiedAt: null, wildlifeVictoriaRef: null, createdAt: D, updatedAt: D, clerkUserId: 'user-1',
  clerkOrganizationId: 'org-1', carerId: null,
};

function patchReq(body: unknown) {
  return new Request('http://t.localhost/api/animals/animal-1', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
const ctx = { params: Promise.resolve({ id: 'animal-1' }) };

describe('PATCH /api/animals/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: 'user-1', orgId: 'org-1' });
    mockGetUserRole.mockResolvedValue('ADMIN');
    mockFindFirst.mockResolvedValue(animal);
    mockUpdateAnimal.mockResolvedValue({ ...animal, name: 'Updated' });
  });

  it('returns 401 when unauthenticated', async () => {
    mockAuth.mockResolvedValue({ userId: null, orgId: null });
    const res = await PATCH(patchReq({ name: 'Updated' }), ctx);
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid status value', async () => {
    const res = await PATCH(patchReq({ status: 'NOPE' }), ctx);
    expect(res.status).toBe(400);
    expect(mockUpdateAnimal).not.toHaveBeenCalled();
  });

  it('returns 404 when the animal does not exist', async () => {
    mockFindFirst.mockResolvedValue(null);
    const res = await PATCH(patchReq({ name: 'Updated' }), ctx);
    expect(res.status).toBe(404);
  });

  it('updates and returns 200 with a schema-valid animal', async () => {
    const res = await PATCH(patchReq({ name: 'Updated' }), ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.name).toBe('Updated');
    expect(body.dateFound).toBe('2026-01-01T00:00:00.000Z');
  });

  it('keeps the existing ID when the ID box is left blank on edit', async () => {
    for (const blank of [null, '', '   ']) {
      mockUpdateAnimal.mockClear();
      const res = await PATCH(patchReq({ name: 'Updated', orgAnimalId: blank }), ctx);
      expect(res.status).toBe(200);
      const saved = mockUpdateAnimal.mock.calls[0][1];
      expect(saved).not.toHaveProperty('orgAnimalId');
      expect(saved.name).toBe('Updated');
    }
  });

  it('checks the DEECA notified date against the found date that will be saved', async () => {
    const ok = await PATCH(patchReq({ deecaNotifiedAt: '2026-01-05' }), ctx);
    expect(ok.status).toBe(200);
    expect((await PATCH(patchReq({ deecaNotifiedAt: null }), ctx)).status).toBe(200);
    mockUpdateAnimal.mockClear();
    for (const bad of [
      { deecaNotifiedAt: '2026-02-30' },
      { deecaNotifiedAt: '2025-12-01' },
      { deecaNotifiedAt: '2026-01-05', dateFound: '2026-01-10T00:00:00Z' },
    ]) {
      expect((await PATCH(patchReq(bad), ctx)).status).toBe(422);
    }
    mockFindFirst.mockResolvedValue({ ...animal, deecaNotifiedAt: new Date('2026-01-05') });
    expect((await PATCH(patchReq({ dateFound: '2026-01-10T00:00:00Z' }), ctx)).status).toBe(422);
    expect(mockUpdateAnimal).not.toHaveBeenCalled();
    expect((await PATCH(patchReq({ name: 'Updated' }), ctx)).status).toBe(200);
  });

  it('lets an all-records carer set the DEECA date only on their own animals', async () => {
    mockGetUserRole.mockResolvedValue('CARER_ALL');
    expect((await PATCH(patchReq({ deecaNotifiedAt: '2026-01-05' }), ctx)).status).toBe(403);
    expect((await PATCH(patchReq({ deecaNotifiedAt: null }), ctx)).status).toBe(403);
    expect(mockUpdateAnimal).not.toHaveBeenCalled();
    expect((await PATCH(patchReq({ name: 'Updated' }), ctx)).status).toBe(200);
    mockFindFirst.mockResolvedValue({ ...animal, carerId: 'user-1' });
    expect((await PATCH(patchReq({ deecaNotifiedAt: '2026-01-05' }), ctx)).status).toBe(200);
  });

  it('refuses to save dates that someone else changed after they were checked', async () => {
    await PATCH(patchReq({ name: 'Updated' }), ctx);
    expect(mockUpdateAnimal.mock.calls[0][3]).toBeUndefined();
    mockUpdateAnimal.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('No record found', { code: 'P2025', clientVersion: 'test' })
    );
    const res = await PATCH(patchReq({ dateFound: '2026-01-02T00:00:00Z' }), ctx);
    expect(res.status).toBe(409);
    expect(mockUpdateAnimal.mock.calls[1][3]).toEqual({ dateFound: D, deecaNotifiedAt: null, carerId: null });
  });

  it('stops an all-records carer taking over an animal that is not theirs', async () => {
    mockGetUserRole.mockResolvedValue('CARER_ALL');
    mockFindFirst.mockResolvedValue({ ...animal, carerId: 'user-2' });
    for (const carerId of ['user-1', null]) {
      expect((await PATCH(patchReq({ carerId }), ctx)).status).toBe(403);
    }
    expect(mockUpdateAnimal).not.toHaveBeenCalled();
    // The edit form sends the carer back unchanged.
    expect((await PATCH(patchReq({ name: 'Updated', carerId: 'user-2' }), ctx)).status).toBe(200);
    // It isn't saved again, so it can't undo a handover made meanwhile.
    expect(mockUpdateAnimal.mock.calls[0][1]).not.toHaveProperty('carerId');
    mockFindFirst.mockResolvedValue({ ...animal, carerId: 'user-1' });
    expect((await PATCH(patchReq({ carerId: 'user-2' }), ctx)).status).toBe(200);
    mockGetUserRole.mockResolvedValue('COORDINATOR_ALL');
    mockFindFirst.mockResolvedValue({ ...animal, carerId: 'user-2' });
    expect((await PATCH(patchReq({ carerId: 'user-1' }), ctx)).status).toBe(200);
  });

  it('refuses a found date that is not a real date', async () => {
    for (const dateFound of [{ set: '2026-01-10T00:00:00Z' }, 'nonsense', 5]) {
      expect((await PATCH(patchReq({ dateFound }), ctx)).status).toBe(422);
    }
    expect(mockUpdateAnimal).not.toHaveBeenCalled();
  });

  it('still saves a changed ID', async () => {
    mockFindFirst.mockResolvedValueOnce(animal).mockResolvedValueOnce(null);
    const res = await PATCH(patchReq({ orgAnimalId: 'ORG-2026-0099' }), ctx);
    expect(res.status).toBe(200);
    expect(mockUpdateAnimal.mock.calls[0][1].orgAnimalId).toBe('ORG-2026-0099');
  });
});

describe('DELETE /api/animals/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: 'user-1', orgId: 'org-1' });
    mockGetUserRole.mockResolvedValue('ADMIN');
    mockHasPermission.mockReturnValue(true);
    mockDeleteAnimal.mockResolvedValue(undefined);
  });

  it('deletes and returns 200 { ok: true } for an admin', async () => {
    const res = await DELETE(new Request('http://t.localhost/api/animals/animal-1', { method: 'DELETE' }), ctx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mockDeleteAnimal).toHaveBeenCalledWith('animal-1', 'org-1');
  });

  it('returns 403 when the role lacks animal:delete', async () => {
    mockHasPermission.mockReturnValue(false);
    const res = await DELETE(new Request('http://t.localhost/api/animals/animal-1', { method: 'DELETE' }), ctx);
    expect(res.status).toBe(403);
    expect(mockDeleteAnimal).not.toHaveBeenCalled();
  });
});
