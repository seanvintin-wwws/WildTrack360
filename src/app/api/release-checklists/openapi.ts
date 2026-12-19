import { z } from '@/lib/openapi/registry';
import { defineContract } from '@/lib/openapi/contract';
import { CLEARANCE_ROLES } from '@/lib/release-clearance';

const isoDate = () => z.string().openapi({ format: 'date-time' });

export const ReleaseChecklistSchema = z
  .object({
    id: z.string(),
    releaseDate: isoDate(),
    animalId: z.string(),
    releaseLocation: z.string().nullable(),
    releaseCoordinates: z.unknown().nullable(),
    within10km: z.boolean(),
    releaseType: z.string().nullable(),
    fitnessIndicators: z.unknown(),
    vetSignOff: z
      .union([z.boolean(), z.record(z.string(), z.unknown())])
      .nullable()
      .describe('Health clearance (VIC: clearedBy, name, date), vet sign-off (name, signature, date) or a legacy boolean'),
    photos: z.unknown().nullable(),
    completed: z.boolean(),
    notes: z.string().nullable(),
    clerkUserId: z.string(),
    clerkOrganizationId: z.string(),
    createdAt: isoDate(),
    updatedAt: isoDate(),
  })
  .openapi('ReleaseChecklist');

/**
 * Sign-off details: plain text fields only (the pages show them as text). A
 * health clearance (has `clearedBy`) must name a DEECA role, a person and a date.
 */
const VetSignOffInputSchema = z
  .object({
    clearedBy: z.string().optional(),
    name: z.string().optional(),
    date: z.string().optional(),
    signature: z.string().optional(),
    license: z.string().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.clearedBy === undefined) return;
    if (!(CLEARANCE_ROLES as readonly string[]).includes(v.clearedBy)) {
      ctx.addIssue({ code: 'custom', path: ['clearedBy'], message: 'Choose who cleared the animal' });
    }
    if (!v.name?.trim()) ctx.addIssue({ code: 'custom', path: ['name'], message: 'Name is required' });
    if (!v.date?.trim()) ctx.addIssue({ code: 'custom', path: ['date'], message: 'Date is required' });
  });

const ReleaseChecklistCreateSchema = z
  .object({
    releaseDate: z.string().min(1),
    animalId: z.string().min(1),
    releaseLocation: z.string(),
    releaseCoordinates: z.unknown().optional(),
    within10km: z.boolean().optional(),
    releaseType: z.enum(['HARD', 'SOFT', 'PASSIVE']),
    fitnessIndicators: z.unknown().optional(),
    vetSignOff: z.union([z.boolean(), VetSignOffInputSchema]).nullable().optional(),
    photos: z.unknown().optional(),
    completed: z.boolean().optional(),
    notes: z.string().nullable().optional(),
  })
  .passthrough()
  .openapi('ReleaseChecklistCreate');

export const listReleaseChecklistsContract = defineContract({
  method: 'get',
  path: '/api/release-checklists',
  summary: 'List release checklists',
  tags: ['ReleaseChecklists'],
  security: 'clerkSession',
  request: {
    query: z.object({
      animalId: z.string().optional(),
      completed: z.string().optional(),
    }),
  },
  responses: {
    200: { description: 'Checklist list', schema: z.array(ReleaseChecklistSchema) },
    401: { description: 'Unauthorized' },
  },
  successStatus: 200,
});

export const createReleaseChecklistContract = defineContract({
  method: 'post',
  path: '/api/release-checklists',
  summary: 'Create a release checklist',
  tags: ['ReleaseChecklists'],
  security: 'clerkSession',
  request: { body: ReleaseChecklistCreateSchema },
  responses: {
    201: { description: 'Created checklist', schema: ReleaseChecklistSchema },
    400: { description: 'Invalid request body' },
    401: { description: 'Unauthorized' },
  },
  successStatus: 201,
});
