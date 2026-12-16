import { z } from '@/lib/openapi/registry';
import { defineContract } from '@/lib/openapi/contract';
import { MAX_FOREARM_MM, MAX_WEIGHT_GRAMS } from '@/lib/weigh-in';

const WeighInEntrySchema = z
  .object({
    animalId: z.string().min(1),
    weightGrams: z.number().positive().max(MAX_WEIGHT_GRAMS).nullable().optional(),
    armLengthMm: z.number().positive().max(MAX_FOREARM_MM).nullable().optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .openapi('WeighInEntry');

export const createWeighInsContract = defineContract({
  method: 'post',
  path: '/api/weigh-ins',
  summary: 'Record weight and forearm for several animals at once (all or nothing)',
  tags: ['Animals'],
  security: 'clerkSession',
  request: {
    body: z.object({
      date: z.string().datetime({ offset: true }),
      entries: z.array(WeighInEntrySchema).min(1).max(100),
    }),
  },
  responses: {
    201: {
      description: 'Saved. alreadySaved counts entries skipped as a repeat of one just sent.',
      schema: z.object({ saved: z.number(), alreadySaved: z.number() }),
    },
    400: { description: 'Invalid request body' },
    401: { description: 'Unauthorized' },
    403: { description: 'Forbidden' },
    404: { description: 'Animal not found' },
  },
  successStatus: 201,
});
