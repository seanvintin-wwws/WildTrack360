// Pure helpers for translating a transfer request into the side effects
// that need to land on the Animal row. Pulled out of the transfers route
// handler so the mapping is unit-testable without mocking Prisma/Clerk.

import type { $Enums } from '@prisma/client';
import { VIC_FATE_CATEGORY, lookupVicFateLabel } from './vic-picklists';
import { vicIsoDate } from './vic-date';

export type TransferType = $Enums.TransferType;
export type AnimalStatus = $Enums.AnimalStatus;

// The animal statuses that each (non-internal) transfer type places the
// animal into. Internal carer transfers preserve the animal's current status.
const STATUS_FOR_TYPE: Partial<Record<TransferType, AnimalStatus>> = {
  INTER_ORGANISATION: 'TRANSFERRED',
  VET_TRANSFER: 'TRANSFERRED',
  PERMANENT_CARE_PLACEMENT: 'PERMANENT_CARE',
  RELEASE_TRANSFER: 'TRANSFERRED',
};

export function newAnimalStatusForTransfer(
  transferType: TransferType,
  currentStatus: AnimalStatus,
): AnimalStatus {
  if (transferType === 'INTERNAL_CARER') return currentStatus;
  return STATUS_FOR_TYPE[transferType] ?? 'TRANSFERRED';
}

export interface AnimalUpdateForTransferInput {
  transferType: TransferType;
  newStatus: AnimalStatus;
  toCarerId?: string | null;
  transferDate: Date;
  reasonForTransfer: string;
  /** Victoria only: what DEECA's record sheet needs. */
  vic?: VicTransferDetails | null;
}

export interface VicTransferDetails {
  fateCode: string;
  suburb: string;
  postcode: string;
}

export interface AnimalUpdateForTransfer {
  status: AnimalStatus;
  carerId?: string;
  outcomeDate?: Date;
  outcomeReason?: string;
  outcome?: string;
  vicFateCode?: string;
  releaseSuburb?: string;
  releasePostcode?: string;
}

/** Why a Victorian transfer can't be saved, or null when it is fine. */
export function vicTransferProblem(input: {
  transferType: TransferType;
  transferDate: Date;
  dateFound: Date;
  vic: VicTransferDetails;
  now?: Date;
}): string | null {
  if (VIC_FATE_CATEGORY[input.vic.fateCode] !== 'transferred' || input.transferType === 'INTERNAL_CARER') {
    return 'Choose where the animal was transferred.';
  }
  if (!input.vic.suburb || !input.vic.postcode) {
    return 'The suburb and postcode the animal went to are required.';
  }
  const day = vicIsoDate(input.transferDate);
  if (day > vicIsoDate(input.now)) return 'The transfer date cannot be in the future.';
  if (day < vicIsoDate(input.dateFound)) return 'The transfer date is before the day the animal was found.';
  return null;
}

// Compute the Animal row patch for a transfer. Two NSW-relevant rules:
//   1. Internal carer transfers hand custody to the new carer so the
//      animal's carerId (which exports as "Rehabilitator name") tracks the
//      current custodian. toCarerId is required in this case — the helper
//      fails fast rather than producing a silent no-op that leaves the
//      carerId stale.
//   2. Non-internal transfers terminate the animal's active rehab and
//      stamp the outcome date/reason.
export function animalUpdateForTransfer(
  input: AnimalUpdateForTransferInput,
): AnimalUpdateForTransfer {
  const patch: AnimalUpdateForTransfer = { status: input.newStatus };

  if (input.transferType === 'INTERNAL_CARER') {
    if (!input.toCarerId) {
      throw new Error(
        'toCarerId is required for INTERNAL_CARER transfers — internal carer handoff must name the new carer.',
      );
    }
    patch.carerId = input.toCarerId;
  } else {
    patch.outcomeDate = input.transferDate;
    patch.outcomeReason = input.reasonForTransfer;
    if (input.vic) {
      // The record sheet reads where a transferred animal went from these.
      patch.vicFateCode = input.vic.fateCode;
      patch.outcome = lookupVicFateLabel(input.vic.fateCode);
      patch.releaseSuburb = input.vic.suburb;
      patch.releasePostcode = input.vic.postcode;
    }
  }

  return patch;
}
