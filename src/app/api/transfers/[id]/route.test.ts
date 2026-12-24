import { describe, it, expect, beforeEach, vi } from 'vitest';

const { mockTransfer, mockHasPermission, mockCanAccess } = vi.hoisted(() => ({
  mockTransfer: { findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
  mockHasPermission: vi.fn(),
  mockCanAccess: vi.fn(),
}));

vi.mock('@/lib/clerk-server', () => ({ auth: async () => ({ userId: 'user-1', orgId: 'org-1' }) }));
vi.mock('@/lib/prisma', () => ({ prisma: { animalTransfer: mockTransfer } }));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/lib/rbac', () => ({ getUserRole: vi.fn(), hasPermission: mockHasPermission, canAccessAnimal: mockCanAccess }));

import { DELETE, GET, PATCH } from './route';

const ctx = { params: Promise.resolve({ id: 'transfer-1' }) };
const call = {
  GET: () => GET(new Request('http://t.localhost/api/transfers/transfer-1'), ctx),
  PATCH: () => PATCH(new Request('http://t.localhost/api/transfers/transfer-1', {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ receivingEntity: 'Sample Shelter' }),
  }), ctx),
  DELETE: () => DELETE(new Request('http://t.localhost/api/transfers/transfer-1', { method: 'DELETE' }), ctx),
};

describe('/api/transfers/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
    mockCanAccess.mockResolvedValue(true);
    mockTransfer.findFirst.mockResolvedValue({ id: 'transfer-1', animalId: 'animal-1', animal: { id: 'animal-1', species: 'Echidna', carerId: null } });
  });

  it.each(['GET', 'PATCH', 'DELETE'] as const)('%s is only for people who manage transfers for that animal', async (method) => {
    mockHasPermission.mockReturnValue(false);
    expect((await call[method]()).status).toBe(403);
    mockHasPermission.mockReturnValue(true);
    mockCanAccess.mockResolvedValue(false);
    expect((await call[method]()).status).toBe(403);
    mockTransfer.findFirst.mockResolvedValue(null);
    expect((await call[method]()).status).toBe(404);
    expect(mockTransfer.update).not.toHaveBeenCalled();
    expect(mockTransfer.delete).not.toHaveBeenCalled();
  });

  it('deletes a transfer for someone who may', async () => {
    expect((await call.DELETE()).status).toBe(200);
    expect(mockTransfer.delete).toHaveBeenCalledWith({ where: { id: 'transfer-1' } });
  });
});
