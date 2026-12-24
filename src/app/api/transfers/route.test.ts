import { describe, it, expect, beforeEach, vi } from 'vitest';

const { mockAuth, mockPrisma, mockLogAudit, mockGetUserRole, mockHasPermission, mockCanAccess, mockSpecies, mockJurisdiction } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockPrisma: {
    animalTransfer: { findMany: vi.fn(), create: vi.fn() },
    animal: { findFirst: vi.fn(), update: vi.fn() },
    carerProfile: { findFirst: vi.fn() },
    permanentCareApplication: { findFirst: vi.fn() },
    $transaction: vi.fn(),
  },
  mockLogAudit: vi.fn(),
  mockGetUserRole: vi.fn(),
  mockHasPermission: vi.fn(),
  mockCanAccess: vi.fn(),
  mockSpecies: vi.fn(),
  mockJurisdiction: vi.fn(),
}));

vi.mock('@/lib/clerk-server', () => ({ auth: mockAuth }));
vi.mock('@/lib/prisma', () => ({ prisma: mockPrisma }));
vi.mock('@/lib/audit', () => ({ logAudit: mockLogAudit }));
vi.mock('@/lib/rbac', () => ({ getUserRole: mockGetUserRole, hasPermission: mockHasPermission, canAccessAnimal: mockCanAccess, getAuthorisedSpecies: mockSpecies }));
vi.mock('@/lib/compliance-guardrails', () => ({ validateTransferRecord: () => ({ allowed: true }) }));
vi.mock('@/lib/server-config', () => ({ lookUpJurisdiction: mockJurisdiction }));
vi.mock('@/lib/transfer-effects', async (original) => ({
  ...(await original<typeof import('@/lib/transfer-effects')>()),
  animalUpdateForTransfer: () => ({}),
  newAnimalStatusForTransfer: () => 'IN_TRANSFER',
}));

import { Prisma } from '@prisma/client';
import { GET, POST } from './route';

const D = new Date('2026-01-01T00:00:00.000Z');

const baseTransfer = {
  id: 'transfer-1',
  animalId: 'animal-1',
  transferDate: D,
  transferType: 'VET_TRANSFER',
  reasonForTransfer: 'Vet care',
  fromCarerId: null,
  toCarerId: null,
  receivingEntity: 'Vet Clinic',
  receivingEntityType: null,
  receivingLicense: null,
  receivingContactName: null,
  receivingContactPhone: null,
  receivingContactEmail: null,
  receivingOrgAnimalId: null,
  receivingAuthorityType: null,
  authorityEvidenceUrl: null,
  receivingAddress: null,
  receivingSuburb: null,
  receivingState: null,
  receivingPostcode: null,
  transferAuthorizedBy: null,
  transferNotes: null,
  documents: null,
  clerkUserId: 'user-1',
  clerkOrganizationId: 'org-1',
  createdAt: D,
  updatedAt: D,
  animal: { id: 'animal-1', name: 'Bob', species: 'Echidna' },
};

const baseAnimal = { id: 'animal-1', status: 'INTAKE', carerId: null, dateFound: new Date('2025-12-01') };

function getReq() {
  return new Request('http://t.localhost/api/transfers', { method: 'GET' });
}

function postReq(body: unknown) {
  return new Request('http://t.localhost/api/transfers', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('GET /api/transfers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: 'user-1', orgId: 'org-1' });
    mockPrisma.animalTransfer.findMany.mockResolvedValue([baseTransfer]);
    mockHasPermission.mockReturnValue(true);
    mockSpecies.mockResolvedValue(null);
  });

  it('is only for people who manage transfers, and only their animals', async () => {
    mockSpecies.mockResolvedValue(['Echidna']);
    expect((await GET(getReq())).status).toBe(200);
    expect(mockPrisma.animalTransfer.findMany.mock.calls[0][0].where.animal.OR).toEqual([
      { carerId: 'user-1' }, { species: { equals: 'Echidna', mode: 'insensitive' } },
    ]);
    mockHasPermission.mockReturnValue(false);
    expect((await GET(getReq())).status).toBe(403);
    expect(mockPrisma.animalTransfer.findMany).toHaveBeenCalledTimes(1);
  });

  it('returns 200 with schema-valid transfer list', async () => {
    const res = await GET(getReq());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body[0].id).toBe('transfer-1');
    expect(body[0].transferType).toBe('VET_TRANSFER');
  });
});

describe('POST /api/transfers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: 'user-1', orgId: 'org-1' });
    mockGetUserRole.mockResolvedValue('admin');
    mockHasPermission.mockReturnValue(true);
    mockCanAccess.mockResolvedValue(true);
    mockJurisdiction.mockResolvedValue('NSW');
    mockPrisma.animal.findFirst.mockResolvedValue(baseAnimal);
    mockPrisma.$transaction.mockResolvedValue([baseTransfer, baseAnimal]);
  });

  it('returns 400 when required fields missing before calling transaction', async () => {
    const res = await POST(postReq({}));
    expect(res.status).toBe(400);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns 201 with transfer and updatedAnimal on valid body', async () => {
    const res = await POST(postReq({
      animalId: 'animal-1',
      transferDate: '2026-01-01',
      reasonForTransfer: 'Vet care',
      receivingEntity: 'Vet Clinic',
      transferType: 'VET_TRANSFER',
    }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.transfer.id).toBe('transfer-1');
    expect(body.updatedAnimal.id).toBe('animal-1');
  });

  it('refuses a coordinator who cannot edit the animal', async () => {
    mockCanAccess.mockResolvedValue(false);
    const res = await POST(postReq({
      animalId: 'animal-1', transferDate: '2026-01-01', reasonForTransfer: 'Vet care',
      receivingEntity: 'Vet Clinic', transferType: 'VET_TRANSFER',
    }));
    expect(res.status).toBe(403);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('saves nothing if the state lookup fails or the animal has just changed', async () => {
    const sent = {
      animalId: 'animal-1', transferDate: '2026-01-01', reasonForTransfer: 'Vet care',
      receivingEntity: 'Vet Clinic', transferType: 'VET_TRANSFER',
    };
    mockJurisdiction.mockRejectedValueOnce(new Error('Clerk is down'));
    expect((await POST(postReq(sent))).status).toBe(503);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    mockPrisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('No record found', { code: 'P2025', clientVersion: 'test' })
    );
    expect((await POST(postReq(sent))).status).toBe(409);
    expect(mockPrisma.animal.update.mock.calls[0][0].where).toMatchObject({ clerkOrganizationId: 'org-1', carerId: null, status: 'INTAKE' });
  });

  it('needs the DEECA details for a Victorian shelter, and only there', async () => {
    const sent = {
      animalId: 'animal-1', transferDate: '2026-01-01', reasonForTransfer: 'Specialist care',
      receivingEntity: 'Sample Shelter', transferType: 'INTER_ORGANISATION',
    };
    const vicDetails = { vicFateCode: '90', receivingSuburb: 'Sampletown', receivingPostcode: '3999' };
    expect((await POST(postReq({ ...sent, ...vicDetails }))).status).toBe(422);
    mockJurisdiction.mockResolvedValue('VIC');
    expect((await POST(postReq(sent))).status).toBe(422);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect((await POST(postReq({ ...sent, ...vicDetails }))).status).toBe(201);
    // A repeat must not overwrite where the animal went.
    mockPrisma.animal.findFirst.mockResolvedValue({ ...baseAnimal, status: 'TRANSFERRED' });
    expect((await POST(postReq({ ...sent, ...vicDetails }))).status).toBe(422);
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('does not need the state lookup for a handover inside the shelter', async () => {
    mockJurisdiction.mockRejectedValue(new Error('Clerk is down'));
    mockPrisma.carerProfile.findFirst.mockResolvedValue({ id: 'user-2' });
    const res = await POST(postReq({
      animalId: 'animal-1', transferDate: '2026-01-01', reasonForTransfer: 'New carer',
      receivingEntity: 'Carer', transferType: 'INTERNAL_CARER', toCarerId: 'user-2',
    }));
    expect(res.status).toBe(201);
  });
});
