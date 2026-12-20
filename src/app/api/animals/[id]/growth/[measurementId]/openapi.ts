import { z } from '@/lib/openapi/registry';
import { defineContract } from '@/lib/openapi/contract';
import { MAX_FOREARM_MM, MAX_WEIGHT_GRAMS } from '@/lib/weigh-in';
import { GrowthMeasurementSchema } from '../openapi';

export const deleteGrowthContract = defineContract({
  method: 'delete',
  path: '/api/animals/{id}/growth/{measurementId}',
  summary: 'Delete a growth measurement',
  tags: ['Animals'],
  security: 'clerkSession',
  request: { params: z.object({ id: z.string(), measurementId: z.string() }) },
  responses: {
    200: { description: 'Deleted', schema: z.object({ success: z.boolean() }) },
    401: { description: 'Unauthorized' },
    403: { description: 'Forbidden' },
    404: { description: 'Animal or measurement not found' },
  },
  successStatus: 200,
});

export const updateGrowthContract = defineContract({
  method: 'patch',
  path: '/api/animals/{id}/growth/{measurementId}',
  summary: 'Correct a growth measurement',
  tags: ['Animals'],
  security: 'clerkSession',
  request: {
    params: z.object({ id: z.string(), measurementId: z.string() }),
    body: z.object({
      date: z.string().datetime({ offset: true }).optional(),
      weightGrams: z.number().positive().max(MAX_WEIGHT_GRAMS).nullable().optional(),
      armLengthMm: z.number().positive().max(MAX_FOREARM_MM).nullable().optional(),
      leftForearmMm: z.number().positive().max(MAX_FOREARM_MM).nullable().optional(),
      rightForearmMm: z.number().positive().max(MAX_FOREARM_MM).nullable().optional(),
      notes: z.string().max(2000).nullable().optional(),
    }),
  },
  responses: {
    200: { description: 'The corrected measurement', schema: GrowthMeasurementSchema },
    400: { description: 'Invalid request body' },
    401: { description: 'Unauthorized' },
    403: { description: 'Forbidden' },
    404: { description: 'Animal or measurement not found' },
  },
  successStatus: 200,
});
