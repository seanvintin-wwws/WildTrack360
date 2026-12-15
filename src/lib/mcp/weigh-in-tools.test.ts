import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

const { mockAnimals, mockSave } = vi.hoisted(() => ({ mockAnimals: vi.fn(), mockSave: vi.fn() }));
vi.mock('./context', async (original) => ({
  ...(await original<typeof import('./context')>()),
  resolveMcpContext: vi.fn().mockResolvedValue({ userId: 'u1', orgId: 'o1', role: 'ADMIN' }),
}));
vi.mock('@/lib/weigh-in-server', () => ({
  getWeighInAnimals: mockAnimals,
  recordableAnimalWhere: vi.fn().mockResolvedValue({}),
  saveWeighIns: mockSave,
}));

import { registerWildTrackTools } from './tools';

async function call(args: Record<string, unknown>) {
  const server = new McpServer({ name: 't', version: '1' });
  const client = new Client({ name: 't', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  registerWildTrackTools(server);
  await server.connect(b);
  await client.connect(a);
  try {
    const r = await client.callTool({ name: 'record_weigh_ins', arguments: args });
    const text = (r.content as { text: string }[])[0].text;
    return { isError: Boolean(r.isError), text, data: r.isError ? null : JSON.parse(text) };
  } finally {
    await client.close();
    await server.close();
  }
}

describe('record_weigh_ins', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAnimals.mockResolvedValue([
      {
        id: 'a1', name: 'Pink', orgAnimalId: 'ORG-1', species: 'Bat',
        history: [{ date: '2026-01-01T02:00:00Z', weightGrams: 176, armLengthMm: 107 }],
      },
      { id: 'a2', name: 'Grey', orgAnimalId: 'ORG-2', species: 'Bat', history: [] },
    ]);
    mockSave.mockResolvedValue({ saved: 1, alreadySaved: 0 });
  });

  it('previews with warnings and saves nothing until confirmed', async () => {
    const r = await call({ entries: [{ animal: 'pink', weightGrams: 150, forearmMm: 112 }], date: '2026-01-07' });
    expect(r.data.saved).toBe(false);
    expect(r.data.entries[0].previous).toEqual({ day: '2026-01-01', weightGrams: 176, forearmMm: 107 });
    expect(r.data.entries[0].warnings[0]).toContain('down 26 g');
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('saves once confirmed', async () => {
    const r = await call({ entries: [{ animal: 'ORG-2', weightGrams: 198 }], date: '2026-01-07', confirmed: true });
    expect(r.isError).toBe(false);
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', orgId: 'o1' }),
      [{ animalId: 'a2', weightGrams: 198, armLengthMm: null, notes: null }],
      new Date('2026-01-07T02:00:00Z'),
      'mcp'
    );
  });

  it('saves nothing at all if one name is wrong, even when confirmed', async () => {
    const r = await call({
      entries: [{ animal: 'Pink', weightGrams: 190 }, { animal: 'Purple', weightGrams: 200 }],
      confirmed: true,
    });
    expect(r.isError).toBe(true);
    expect(r.text).toContain('Nothing was saved');
    expect(r.text).toContain('Purple');
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('refuses a future date', async () => {
    const r = await call({ entries: [{ animal: 'Pink', weightGrams: 190 }], date: '2999-01-01', confirmed: true });
    expect(r.isError).toBe(true);
    expect(mockSave).not.toHaveBeenCalled();
  });
});
