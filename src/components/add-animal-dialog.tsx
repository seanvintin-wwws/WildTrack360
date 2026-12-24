"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch, type Control } from "react-hook-form"
import * as z from "zod"
import { format, parse } from "date-fns"
import { AlertTriangle, CalendarIcon, Camera, Loader2, Rocket, X } from "lucide-react"


import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { VicCaseSheetFields } from "@/components/vic-case-sheet-fields"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Animal } from '@prisma/client';
import { getUserFriendlyErrorMessage } from "@/lib/user-friendly-error"
import { forearmInUse, isBatSpecies } from "@/lib/forearm"
import { sydneyDate } from "@/lib/feed-alerts"
import { threatenedInVictoria } from "@/lib/vic-threatened-species"
import { MAX_FOREARM_MM, MAX_WEIGHT_GRAMS, parseMeasurement } from "@/lib/weigh-in"

type CreateAnimalData = {
  vicAgeCode?: string | null;
  vicInjuryCode?: string | null;
  vicCauseCode?: string | null;
  vicFateCode?: string | null;
  vicFoundRef?: string | null;
  name: string;
  species: string;
  sex?: string | null;
  ageClass?: string | null;
  age?: string | null;
  dateOfBirth?: Date | null;
  status: 'ADMITTED' | 'IN_CARE' | 'READY_FOR_RELEASE' | 'RELEASED' | 'DECEASED' | 'TRANSFERRED' | 'PERMANENT_CARE';
  dateFound: Date;
  dateReleased: Date | null;
  outcomeDate: Date | null;
  outcome: string | null;
  photo: string | null;
  /** Left out on an edit that doesn't change them, so the saved notes stay. */
  notes?: string | null;
  rescueLocation: string | null;
  rescueCoordinates: { lat: number; lng: number } | null;
  // Detailed rescue address fields
  rescueAddress?: string | null;
  rescueSuburb?: string | null;
  rescuePostcode?: string | null;
  // Release location fields
  releaseLocation?: string | null;
  releaseCoordinates?: { lat: number; lng: number } | null;
  releaseAddress?: string | null;
  releaseSuburb?: string | null;
  releasePostcode?: string | null;
  releaseNotes?: string | null;
  carerId: string | null;
  orgAnimalId?: string | null;
  wildlifeVictoriaRef?: string | null;
  _autoGenerateOrgAnimalId?: boolean;
  // NSW-specific fields
  encounterType?: string | null;
  initialWeightGrams?: number | null;
  animalCondition?: string | null;
  pouchCondition?: string | null;
  fate?: string | null;
  tagBandColourNumber?: string | null;
  microchipNumber?: string | null;
  // Inter-org transfer provenance (NSW)
  sourceOrgAnimalId?: string | null;
  interOrgTransferReceived?: boolean;
  /** Weight and forearms taken on arrival, saved as the first weigh-in. */
  intakeMeasurement?: {
    measuredOn: string;
    weightGrams: number | null;
    leftForearmMm: number | null;
    rightForearmMm: number | null;
  };
};
import { LocationPicker } from "@/components/location-picker"
import { getPhotoUrl } from "@/lib/photo-url"
import { PHOTO_ACCEPT, preparePhotoForUpload, readPreview, readUploadError } from "@/lib/upload-client"
import { getCurrentJurisdiction } from '@/lib/config'
import {
  NSW_SEX,
  NSW_POUCH_CONDITION,
  NSW_ANIMAL_CONDITION,
  NSW_ENCOUNTER_TYPE,
  NSW_FATE,
  validateNswLocation,
} from '@/lib/nsw-reference-data'
import { SPECIES_NOT_LISTED, composeNotesForSpecies, isAggregateRiskIntake } from '@/lib/nsw-species'
import { SpeciesCombobox } from '@/components/species-combobox'
import { keepUnseenFields } from '@/lib/animal-edit'

// When editing an animal whose stored value is not in the current NSW
// picklist (e.g. legacy en-dash values), render it as a disabled option so
// the dropdown reflects the saved state and prompts the user to reselect.
function legacyFallbackOption(currentValue: string | null | undefined, values: readonly string[]): string | null {
  const v = (currentValue ?? '').trim();
  if (!v) return null;
  return values.includes(v) ? null : v;
}

// When an animal is edited and its species is the NSW sentinel, try to recover
// the full species name that was encoded into notes so the form can pre-fill.
const FULL_SPECIES_NAME_PREFIX = 'Full species name: ';
function extractFullSpeciesName(notes: string | null | undefined): string {
  if (!notes) return '';
  const firstLine = notes.split('\n')[0] ?? '';
  return firstLine.startsWith(FULL_SPECIES_NAME_PREFIX)
    ? firstLine.slice(FULL_SPECIES_NAME_PREFIX.length).trim()
    : '';
}

type IntakeBoxes = {
  species?: string;
  speciesNotListedFullName?: string;
  dateFound?: Date;
  intakeWeight?: string;
  intakeForearmLeft?: string;
  intakeForearmRight?: string;
  intakeMeasuredOn?: string;
};

function showsForearms(v: Pick<IntakeBoxes, 'species' | 'speciesNotListedFullName'>): boolean {
  return isBatSpecies(v.species === SPECIES_NOT_LISTED ? v.speciesNotListedFullName : v.species);
}

function measuredDay(v: IntakeBoxes): string {
  return v.intakeMeasuredOn || sydneyDate(v.dateFound ?? new Date());
}

/** What will be saved as the first weigh-in, or undefined when nothing was entered. */
function readIntakeMeasurement(v: IntakeBoxes): CreateAnimalData['intakeMeasurement'] {
  const forearms = showsForearms(v);
  const weightGrams = parseMeasurement(v.intakeWeight ?? '', MAX_WEIGHT_GRAMS);
  const leftForearmMm = forearms ? parseMeasurement(v.intakeForearmLeft ?? '', MAX_FOREARM_MM) : null;
  const rightForearmMm = forearms ? parseMeasurement(v.intakeForearmRight ?? '', MAX_FOREARM_MM) : null;
  if (weightGrams == null && leftForearmMm == null && rightForearmMm == null) return undefined;
  return { measuredOn: measuredDay(v), weightGrams, leftForearmMm, rightForearmMm };
}

const addAnimalSchema = z.object({
  orgAnimalId: z.string().optional().transform(v => v?.trim() || undefined),
  wildlifeVictoriaRef: z.string().optional().transform(v => v?.trim() || undefined),
  name: z.string().min(1, "Name is required").min(2, "Name must be at least 2 characters"),
  species: z.string().min(1, "Species is required"),
  sex: z.string().optional(),
  ageClass: z.string().optional(),
  age: z.string().optional(),
  dateOfBirth: z.date().optional().nullable(),
  dateFound: z.date({ error: (issue) => issue.input === undefined ? "Date found is required" : undefined }),
  /** Only shown for a deceased animal. Saved as its outcome date. */
  dateOfDeath: z.date().optional().nullable(),
  carer: z.string().optional(),
  status: z.enum(["ADMITTED","IN_CARE","READY_FOR_RELEASE","RELEASED","DECEASED","TRANSFERRED","PERMANENT_CARE"], {
    error: (issue) => issue.input === undefined ? "Status is required" : undefined
  }),
  rescueLocation: z.string().optional(),
  // Saved records with no map pin hold null here, which must not block a save.
  rescueCoordinates: z.object({ lat: z.number(), lng: z.number() }).nullish().transform(v => v ?? undefined),
  // Detailed address fields
  rescueAddress: z.string().optional(),
  rescueSuburb: z.string().optional(),
  rescuePostcode: z.string().optional(),
  // NSW-specific fields
  encounterType: z.string().optional(),
  initialWeightGrams: z.number().min(0).optional(),
  animalCondition: z.string().optional(),
  pouchCondition: z.string().optional(),
  fate: z.string().optional(),
  tagBandColourNumber: z.string().optional(),
  microchipNumber: z.string().optional(),
  speciesNotListedFullName: z.string().optional(),
  interOrgTransferReceived: z.boolean().optional(),
  sourceOrgAnimalId: z.string().optional(),
  // VIC-specific fields (DEECA Wildlife Shelter Record Sheet)
  vicAgeCode: z.string().optional(),
  vicInjuryCode: z.string().optional(),
  vicCauseCode: z.string().optional(),
  vicFateCode: z.string().optional(),
  vicFoundRef: z.string().optional(),
  // Optional measurements on arrival. Kept as typed until they are saved.
  intakeWeight: z.string().optional(),
  intakeForearmLeft: z.string().optional(),
  intakeForearmRight: z.string().optional(),
  /** Blank means the day the animal was found. */
  intakeMeasuredOn: z.string().optional(),
}).superRefine((data, ctx) => {
  const boxes = [
    ['intakeWeight', MAX_WEIGHT_GRAMS, 'grams'],
    ['intakeForearmLeft', MAX_FOREARM_MM, 'millimetres'],
    ['intakeForearmRight', MAX_FOREARM_MM, 'millimetres'],
  ] as const;
  for (const [path, max, unit] of boxes) {
    // Forearm boxes are hidden for other species, so never block on them there.
    if (path !== 'intakeWeight' && !showsForearms(data)) continue;
    const typed = data[path]?.trim();
    if (typed && parseMeasurement(typed, max) == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [path],
        message: `Enter a number in ${unit}, or leave it blank`,
      });
    }
  }
  if (readIntakeMeasurement(data)) {
    const day = measuredDay(data);
    if (day > sydneyDate(new Date())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['intakeMeasuredOn'], message: 'This day is in the future' });
    } else if (day < sydneyDate(data.dateFound)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['intakeMeasuredOn'], message: 'This is before the day the animal was found' });
    }
  }
  if (data.status === 'DECEASED' && data.dateOfDeath && sydneyDate(data.dateOfDeath) < sydneyDate(data.dateFound)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['dateOfDeath'], message: 'This is before the day the animal was found' });
  }
  if (data.species === SPECIES_NOT_LISTED) {
    const name = (data.speciesNotListedFullName ?? '').trim();
    if (name.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['speciesNotListedFullName'],
        message: 'Full species name is required when "Species not listed" is selected',
      });
    }
  }
  if (data.interOrgTransferReceived) {
    const src = (data.sourceOrgAnimalId ?? '').trim();
    if (src.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourceOrgAnimalId'],
        message: 'Source orgAnimalId from the transferring group is required',
      });
    }
  }
})

type AddAnimalFormValues = z.infer<typeof addAnimalSchema>

function savedDateOfDeath(animal: Pick<Animal, 'status' | 'outcomeDate'>): Date | undefined {
  return animal.status === 'DECEASED' && animal.outcomeDate ? new Date(animal.outcomeDate) : undefined
}

/** Optional weight and forearms on arrival. Nothing here is ever required. */
function IntakeMeasurementFields({
  control,
  showWeight,
}: {
  control: Control<z.input<typeof addAnimalSchema>, unknown, AddAnimalFormValues>
  /** NSW already has its own initial weight box. */
  showWeight: boolean
}) {
  const values = useWatch({ control })
  const forearms = showsForearms(values)
  if (!showWeight && !forearms) return null

  const entered = readIntakeMeasurement(values)
  const using = entered && forearmInUse(entered)
  const bothSides = entered?.leftForearmMm != null && entered?.rightForearmMm != null

  const box = (
    name: 'intakeWeight' | 'intakeForearmLeft' | 'intakeForearmRight',
    label: string
  ) => (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input inputMode="decimal" autoComplete="off" {...field} value={field.value ?? ''} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )

  return (
    <fieldset className="space-y-3 rounded-md border p-3">
      <legend className="px-1 text-sm font-medium">Measurements on arrival (optional)</legend>
      {showWeight && box('intakeWeight', 'Weight (g)')}
      {forearms && (
        <>
          <div className="grid grid-cols-2 items-start gap-3">
            {box('intakeForearmLeft', 'Left (L) forearm (mm)')}
            {box('intakeForearmRight', 'Right (R) forearm (mm)')}
          </div>
          <p className="text-sm text-muted-foreground">
            One is enough, both is better. Measure elbow to wrist with the wing folded. If a wing is
            injured, leave that side blank.
          </p>
          {bothSides && (
            <p className="text-sm">
              Both are saved. Age and feeds use the right forearm ({using} mm).
            </p>
          )}
        </>
      )}
      {entered && (
        <FormField
          control={control}
          name="intakeMeasuredOn"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Day measured</FormLabel>
              <FormControl>
                <Input
                  type="date"
                  {...field}
                  value={entered.measuredOn}
                  max={sydneyDate(new Date())}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </fieldset>
  )
}

/** Condition 13 of the DEECA authorisation. A reminder only: it never blocks a save. */
function ThreatenedSpeciesReminder({
  control,
  species,
}: {
  control: Control<z.input<typeof addAnimalSchema>, unknown, AddAnimalFormValues>
  species?: any[]
}) {
  const [picked, typed] = useWatch({ control, name: ['species', 'speciesNotListedFullName'] })
  const entry = species?.find((s: any) => typeof s !== 'string' && (s.value || s.label) === picked)
  const match =
    picked === SPECIES_NOT_LISTED
      ? threatenedInVictoria(typed, typed)
      : threatenedInVictoria(picked, entry?.scientificName)
  if (!match) return null

  const listed = match.taxa.map((t) => `${t.name} (${t.status})`).join(', ')
  return (
    <Alert role="status" variant="default" className="border-amber-300 bg-amber-50">
      <AlertTriangle className="h-5 w-5 text-amber-700" />
      <AlertDescription className="space-y-1 text-base text-amber-900">
        <p className="font-semibold">
          {match.certain
            ? 'Threatened species: tell DEECA within 48 hours'
            : 'This could be a threatened species'}
        </p>
        <p>
          {match.certain ? 'On' : 'Some are on'} Victoria&apos;s threatened list: {listed}.
        </p>
        <p>
          {match.certain ? 'Contact' : 'If it is one of these, contact'} your local DEECA Authorised
          Officer as soon as you can, and within 48 hours of the animal arriving (Condition 13).
          Foster carers: tell your shelter straight away.
        </p>
        <p>Once saved, the animal&apos;s page has a draft email ready to send.</p>
      </AlertDescription>
    </Alert>
  )
}

interface AddAnimalDialogProps {
  isOpen: boolean
  setIsOpen: (isOpen: boolean) => void
  onAnimalAdd: (animalData: CreateAnimalData) => Promise<void>
  animalToEdit?: Animal | null;
  species?: any[];
  /**
   * Species already admitted by this organisation, most recent first. Used to
   * float the handful a shelter actually sees to the top of the picker. Purely
   * an ordering hint — it never changes which species can be selected.
   */
  recentSpecies?: string[];
  carers?: any[];
}

export function AddAnimalDialog({
  isOpen,
  setIsOpen,
  onAnimalAdd,
  animalToEdit,
  species,
  recentSpecies = [],
  carers
}: AddAnimalDialogProps) {
  const { toast } = useToast()
  const router = useRouter()
  const [isLoading, setIsLoading] = React.useState(false)
  const [selectedPhoto, setSelectedPhoto] = React.useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null)
  // The raw S3 key for the existing photo (separate from the display URL)
  const [existingPhotoKey, setExistingPhotoKey] = React.useState<string | null>(null)
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState(false)
  const [isPreparingPhoto, setIsPreparingPhoto] = React.useState(false)
  const photoInputRef = React.useRef<HTMLInputElement>(null)
  const [locationData, setLocationData] = React.useState<{
    // Nullable: with the map gone there is no default position, and an unset
    // location must stay unset rather than defaulting somewhere plausible.
    lat: number | null;
    lng: number | null;
    address: string;
    streetAddress?: string;
    suburb?: string;
    postcode?: string;
    state?: string;
  }>({
    lat: null,
    lng: null,
    address: ''
  });
  
  // Track whether the orgAnimalId was auto-generated (not manually edited)
  const [orgAnimalIdAutoGenerated, setOrgAnimalIdAutoGenerated] = React.useState(false)

  // NSW one-record-per-individual guardrail. When the carer ticks "Multiple
  // animals in this intake", the dialog collects a count and clones the
  // submitted payload that many times — each clone forces a freshly
  // auto-generated orgAnimalId from the org's sequence template, so NSW sees
  // N distinct Datasheet rows instead of one aggregate.
  const [isMultiIntake, setIsMultiIntake] = React.useState(false)
  const [intakeCount, setIntakeCount] = React.useState(2)

  const jurisdiction = getCurrentJurisdiction();
  const isNSW = jurisdiction === 'NSW';
  const isVIC = jurisdiction === 'VIC';

  const isEditMode = !!animalToEdit;

  // Track previous open state to detect when dialog is opened
  const prevIsOpenRef = React.useRef(isOpen);
  const prevAnimalToEditRef = React.useRef(animalToEdit);

  const form = useForm<z.input<typeof addAnimalSchema>, unknown, AddAnimalFormValues>({
    resolver: zodResolver(addAnimalSchema),
    defaultValues: isEditMode && animalToEdit ? {
      orgAnimalId: animalToEdit.orgAnimalId || '',
      name: animalToEdit.name,
      species: animalToEdit.species || 'Other',
      sex: animalToEdit.sex || undefined,
      ageClass: animalToEdit.ageClass || undefined,
      age: animalToEdit.age || undefined,
      dateOfBirth: animalToEdit.dateOfBirth ? new Date(animalToEdit.dateOfBirth) : undefined,
      carer: animalToEdit.carerId || '',
      status: animalToEdit.status,
      dateFound: new Date(animalToEdit.dateFound),
      dateOfDeath: savedDateOfDeath(animalToEdit),
      rescueLocation: animalToEdit.rescueLocation || '',
      rescueCoordinates: (animalToEdit.rescueCoordinates as { lat: number; lng: number } | null) ?? undefined,
      rescueAddress: animalToEdit.rescueAddress || '',
      rescueSuburb: animalToEdit.rescueSuburb || '',
      rescuePostcode: animalToEdit.rescuePostcode || '',
      // NSW-specific fields
      encounterType: animalToEdit.encounterType || undefined,
      initialWeightGrams: animalToEdit.initialWeightGrams || undefined,
      animalCondition: animalToEdit.animalCondition || undefined,
      pouchCondition: animalToEdit.pouchCondition || undefined,
      fate: animalToEdit.fate || undefined,
      tagBandColourNumber: animalToEdit.tagBandColourNumber || '',
      microchipNumber: animalToEdit.microchipNumber || '',
      speciesNotListedFullName: animalToEdit.species === SPECIES_NOT_LISTED
        ? extractFullSpeciesName(animalToEdit.notes)
        : '',
      interOrgTransferReceived: animalToEdit.interOrgTransferReceived ?? false,
      sourceOrgAnimalId: animalToEdit.sourceOrgAnimalId ?? '',
      // VIC-specific fields (DEECA)
      vicAgeCode: animalToEdit.vicAgeCode || undefined,
      vicInjuryCode: animalToEdit.vicInjuryCode || undefined,
      vicCauseCode: animalToEdit.vicCauseCode || undefined,
      vicFateCode: animalToEdit.vicFateCode || undefined,
      vicFoundRef: animalToEdit.vicFoundRef || '',
    } : {
      orgAnimalId: "",
      name: "",
      species: "",
      sex: undefined,
      ageClass: undefined,
      age: undefined,
      dateOfBirth: undefined,
      carer: "",
      status: "IN_CARE",
      dateFound: new Date(),
      dateOfDeath: undefined,
      rescueLocation: "",
      rescueCoordinates: undefined,
      rescueAddress: "",
      rescueSuburb: "",
      rescuePostcode: "",
      // NSW-specific fields
      encounterType: undefined,
      initialWeightGrams: undefined,
      animalCondition: undefined,
      pouchCondition: undefined,
      fate: undefined,
      tagBandColourNumber: "",
      microchipNumber: "",
      speciesNotListedFullName: '',
      interOrgTransferReceived: false,
      sourceOrgAnimalId: '',
      // VIC-specific fields (DEECA)
      vicAgeCode: undefined,
      vicInjuryCode: undefined,
      vicCauseCode: undefined,
      vicFateCode: undefined,
      vicFoundRef: '',
      intakeWeight: '',
      intakeForearmLeft: '',
      intakeForearmRight: '',
      intakeMeasuredOn: '',
    }
  })

  // Only reset form when dialog transitions from closed to open, or when animalToEdit changes
  React.useEffect(() => {
    // Check if dialog just opened (was closed, now open)
    const justOpened = !prevIsOpenRef.current && isOpen;
    // Check if animalToEdit changed while dialog is open
    const animalChanged = isOpen && prevAnimalToEditRef.current !== animalToEdit;
    
    // Update refs for next render
    prevIsOpenRef.current = isOpen;
    prevAnimalToEditRef.current = animalToEdit;
    
    // Only reset if dialog just opened or animal changed while open
    if (!justOpened && !animalChanged) return;
    
    // Reset photo state when dialog opens
    setSelectedPhoto(null)
    setIsUploadingPhoto(false)
    if (photoInputRef.current) photoInputRef.current.value = ''

    if (animalToEdit) {
        // Track the raw S3 key and show preview via authenticated proxy
        setExistingPhotoKey(animalToEdit.photo || null)
        setPhotoPreview(getPhotoUrl(animalToEdit.photo) || null)
        // Ensure we have valid values for all fields
        const carerValue = animalToEdit.carerId || '';
        const speciesValue = animalToEdit.species || '';

        // If editing and already has an orgAnimalId, don't auto-generate
        setOrgAnimalIdAutoGenerated(false)

        form.reset({
            orgAnimalId: animalToEdit.orgAnimalId || '',
            wildlifeVictoriaRef: animalToEdit.wildlifeVictoriaRef || '',
            name: animalToEdit.name,
            species: speciesValue,
            sex: animalToEdit.sex || undefined,
            ageClass: animalToEdit.ageClass || undefined,
            age: animalToEdit.age || undefined,
            dateOfBirth: animalToEdit.dateOfBirth ? new Date(animalToEdit.dateOfBirth) : undefined,
            carer: carerValue,
            status: animalToEdit.status,
            dateFound: new Date(animalToEdit.dateFound),
            dateOfDeath: savedDateOfDeath(animalToEdit),
            rescueLocation: animalToEdit.rescueLocation || '',
            rescueCoordinates: (animalToEdit.rescueCoordinates as { lat: number; lng: number } | null) ?? undefined,
            rescueAddress: animalToEdit.rescueAddress || '',
            rescueSuburb: animalToEdit.rescueSuburb || '',
            rescuePostcode: animalToEdit.rescuePostcode || '',
            // NSW-specific fields
            encounterType: animalToEdit.encounterType || undefined,
            initialWeightGrams: animalToEdit.initialWeightGrams || undefined,
            animalCondition: animalToEdit.animalCondition || undefined,
            pouchCondition: animalToEdit.pouchCondition || undefined,
            fate: animalToEdit.fate || undefined,
            tagBandColourNumber: animalToEdit.tagBandColourNumber || '',
            microchipNumber: animalToEdit.microchipNumber || '',
            speciesNotListedFullName: animalToEdit.species === SPECIES_NOT_LISTED
              ? extractFullSpeciesName(animalToEdit.notes)
              : '',
            interOrgTransferReceived: animalToEdit.interOrgTransferReceived ?? false,
            sourceOrgAnimalId: animalToEdit.sourceOrgAnimalId ?? '',
            vicAgeCode: animalToEdit.vicAgeCode || undefined,
            vicInjuryCode: animalToEdit.vicInjuryCode || undefined,
            vicCauseCode: animalToEdit.vicCauseCode || undefined,
            vicFateCode: animalToEdit.vicFateCode || undefined,
            vicFoundRef: animalToEdit.vicFoundRef || '',
        });
        const coords = animalToEdit.rescueCoordinates as { lat?: number; lng?: number } | null;
        setLocationData({
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          address: animalToEdit.rescueLocation || ''
        });
    } else {
        setExistingPhotoKey(null)
        setPhotoPreview(null)
        setOrgAnimalIdAutoGenerated(true)
        form.reset({
            orgAnimalId: "",
            name: "",
            species: "",
            sex: undefined,
            ageClass: undefined,
            age: undefined,
            dateOfBirth: undefined,
            carer: "",
            status: "IN_CARE",
            dateFound: new Date(),
            dateOfDeath: undefined,
            rescueLocation: "",
            rescueCoordinates: undefined,
            rescueAddress: "",
            rescueSuburb: "",
            rescuePostcode: "",
            // NSW-specific fields
            encounterType: undefined,
            initialWeightGrams: undefined,
            animalCondition: undefined,
            pouchCondition: undefined,
            fate: undefined,
            tagBandColourNumber: "",
            microchipNumber: "",
            speciesNotListedFullName: '',
            interOrgTransferReceived: false,
            sourceOrgAnimalId: '',
            vicAgeCode: undefined,
            vicInjuryCode: undefined,
            vicCauseCode: undefined,
            vicFateCode: undefined,
            vicFoundRef: '',
            intakeWeight: '',
            intakeForearmLeft: '',
            intakeForearmRight: '',
            intakeMeasuredOn: '',
        });
        setLocationData({
          lat: null,
          lng: null,
          address: ''
        });
        // Fetch a preview animal ID for new animals
        const dateFound = form.getValues('dateFound')
        const species = form.getValues('species')
        const params = new URLSearchParams()
        if (dateFound) params.set('intakeDate', dateFound.toISOString())
        if (species) params.set('species', species)
        fetch(`/api/animals/peek-id?${params}`)
          .then(res => res.ok ? res.json() : null)
          .then(data => {
            if (data?.preview) {
              form.setValue('orgAnimalId', data.preview)
              setOrgAnimalIdAutoGenerated(true)
            }
          })
          .catch(() => { /* Silently ignore — user can type manually */ })
    }
  }, [isOpen, animalToEdit, form]);

  // Auto-populate address fields when location changes
  React.useEffect(() => {
    if (locationData.streetAddress !== undefined || locationData.suburb !== undefined || locationData.postcode !== undefined) {
      // Only update if we have structured address data from the map
      if (locationData.streetAddress !== undefined) {
        form.setValue('rescueAddress', locationData.streetAddress);
      }
      if (locationData.suburb !== undefined) {
        form.setValue('rescueSuburb', locationData.suburb);
      }
      if (locationData.postcode !== undefined) {
        form.setValue('rescuePostcode', locationData.postcode);
      }
      form.setValue('rescueLocation', locationData.address);
      if (locationData.lat !== null && locationData.lng !== null) {
        form.setValue('rescueCoordinates', { lat: locationData.lat, lng: locationData.lng });
      }
    }
  }, [locationData, form]);


  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setIsPreparingPhoto(true)
    try {
      const ready = await preparePhotoForUpload(file)
      const image = await readPreview(ready)
      setSelectedPhoto(ready)
      setPhotoPreview(image)
    } catch (error) {
      toast({
        title: "Photo not added",
        description: error instanceof Error ? error.message : "Please try another photo.",
        variant: "destructive",
      })
    } finally {
      input.value = ''
      setIsPreparingPhoto(false)
    }
  }

  const handleRemovePhoto = () => {
    setSelectedPhoto(null)
    setPhotoPreview(null)
    // Clear the existing S3 key so the photo is removed on save
    setExistingPhotoKey(null)
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  async function uploadPhoto(): Promise<string | null> {
    if (!selectedPhoto) return photoPreview // Return existing URL if no new file selected
    setIsUploadingPhoto(true)
    try {
      const formData = new FormData()
      formData.append('file', selectedPhoto)
      const res = await fetch('/api/upload/image', { method: 'POST', body: formData })
      if (!res.ok) {
        throw new Error(await readUploadError(res, 'Photo upload failed'))
      }
      const { url } = await res.json()
      return url
    } catch (error) {
      toast({
        title: "Photo Upload Failed",
        description: error instanceof Error ? error.message : "Failed to upload photo",
        variant: "destructive",
      })
      return null
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  // If a check stops the save, say so. A field the form doesn't show could otherwise block it silently.
  function onInvalid(errors: Record<string, { message?: unknown } | undefined>) {
    const first = Object.entries(errors).find(([, e]) => e)
    const message = first && typeof first[1]?.message === 'string' ? first[1].message : 'Please check the form.'
    toast({
      variant: 'destructive',
      title: isEditMode ? 'Changes not saved' : 'Animal not saved',
      description: message,
      duration: 8000,
    })
  }

  async function onSubmit(data: AddAnimalFormValues): Promise<boolean> {
    // Ask for the date when an animal is being marked deceased. Older records
    // saved without one can still be edited.
    if (data.status === 'DECEASED' && !data.dateOfDeath && animalToEdit?.status !== 'DECEASED') {
      form.setError('dateOfDeath', { message: 'Date of death is required' }, { shouldFocus: true })
      return false
    }
    setIsLoading(true)

    // Upload photo first if a new file was selected
    let photoKey: string | null = null
    if (selectedPhoto) {
      photoKey = await uploadPhoto()
      if (!photoKey) {
        // Upload failed — stop submission so the user can retry or remove the photo
        setIsLoading(false)
        return false
      }
    } else if (existingPhotoKey) {
      // Keep existing S3 key (edit mode, no new photo selected)
      photoKey = existingPhotoKey
    }

    // Check if status is RELEASED to handle release location data
    const isReleased = data.status === 'RELEASED';

    const payload: CreateAnimalData = {
      orgAnimalId: data.orgAnimalId || null,
      wildlifeVictoriaRef: data.wildlifeVictoriaRef || null,
      _autoGenerateOrgAnimalId: orgAnimalIdAutoGenerated,
      name: data.name,
      species: data.species,
      sex: data.sex || null,
      ageClass: data.ageClass || null,
      age: data.age || null,
      dateOfBirth: data.dateOfBirth || null,
      status: data.status,
      dateFound: data.dateFound,
      dateReleased: isReleased ? new Date() : null,
      outcomeDate: isReleased ? new Date() : data.status === 'DECEASED' ? data.dateOfDeath ?? null : null,
      outcome: isReleased ? 'Successfully released' : null,
      photo: photoKey,
      notes: composeNotesForSpecies({
        species: data.species,
        fullSpeciesName: data.speciesNotListedFullName,
        userNotes: null,
      }),
      rescueLocation: data.rescueLocation || locationData.address || null,
      rescueCoordinates: data.rescueCoordinates || (locationData.lat !== null && locationData.lng !== null ? { lat: locationData.lat, lng: locationData.lng } : null),
      // Detailed address fields - these are now auto-populated from map selection
      rescueAddress: data.rescueAddress || null,
      rescueSuburb: data.rescueSuburb || null,
      rescuePostcode: data.rescuePostcode || null,
      carerId: (data.carer && data.carer !== 'default' && data.carer !== 'default-carer' && (carers || []).some((c: any) => c.value === data.carer)) ? data.carer : null,
      // NSW-specific fields
      encounterType: data.encounterType || null,
      initialWeightGrams: data.initialWeightGrams || null,
      animalCondition: data.animalCondition || null,
      pouchCondition: data.pouchCondition || null,
      fate: data.fate || null,
      tagBandColourNumber: data.tagBandColourNumber?.trim() || null,
      microchipNumber: data.microchipNumber?.trim() || null,
      interOrgTransferReceived: data.interOrgTransferReceived ?? false,
      sourceOrgAnimalId: data.interOrgTransferReceived
        ? data.sourceOrgAnimalId?.trim() || null
        : null,
      // VIC-specific fields (DEECA Wildlife Shelter Record Sheet)
      vicAgeCode: data.vicAgeCode || null,
      vicInjuryCode: data.vicInjuryCode || null,
      vicCauseCode: data.vicCauseCode || null,
      vicFateCode: data.vicFateCode || null,
      vicFoundRef: data.vicFoundRef?.trim() || null,
      // Never copied across several animals: each one needs its own weigh-in.
      intakeMeasurement: isEditMode || isMultiIntake ? undefined : readIntakeMeasurement(data),
      // Release location fields when status is RELEASED - use same location data
      ...(isReleased && {
        releaseLocation: locationData.address || null,
        releaseCoordinates: locationData.lat !== null && locationData.lng !== null ? { lat: locationData.lat, lng: locationData.lng } : null,
        releaseAddress: locationData.streetAddress || null,
        releaseSuburb: locationData.suburb || null,
        releasePostcode: locationData.postcode || null,
        releaseNotes: 'Animal released'
      })
    };

    // NSW one-record-per-individual guardrail. When multi-intake is on,
    // submit the payload N times, each forcing a fresh auto-generated
    // orgAnimalId so the server's sequence template assigns unique IDs.
    // Edit mode short-circuits to a single submit (you can't "clone" into
    // an existing record).
    const totalToCreate = !isEditMode && isMultiIntake ? Math.max(2, Math.min(50, intakeCount)) : 1;

    // Multi-intake is not atomic — the server creates each record in its own
    // transaction so a mid-loop failure leaves already-created records
    // persisted. Track createdCount so the error toast can tell the carer
    // exactly how many records survived and how many still need saving.
    let createdCount = 0
    try {
      if (totalToCreate === 1) {
        await onAnimalAdd(
          animalToEdit
            ? keepUnseenFields(
                { ...payload, notes: payload.notes ?? null },
                animalToEdit,
                { carer: data.carer, fullSpeciesName: data.speciesNotListedFullName }
              )
            : payload
        )
        createdCount = 1
      } else {
        for (let i = 0; i < totalToCreate; i++) {
          await onAnimalAdd({
            ...payload,
            orgAnimalId: null,
            _autoGenerateOrgAnimalId: true,
          })
          createdCount++
        }
      }
    } catch (e) {
      const message = getUserFriendlyErrorMessage(
        e,
        "We couldn't save the animal. Please try again."
      )

      // Provide actionable guidance for compliance guardrails
      let description = message
      let title = isEditMode ? 'Changes not saved' : 'Animal not saved'
      if (message.includes('TRANSFERRED') && message.includes('transfer record')) {
        title = 'Status change blocked'
        description = 'To mark this animal as transferred, first go to the Transfers tab and record the transfer details.'
      } else if (message.includes('PERMANENT_CARE') && message.includes('permanent care application')) {
        title = 'Status change blocked'
        description = 'To mark this animal as permanent care, first go to the Permanent Care tab and submit an approved application.'
      }

      if (totalToCreate > 1 && createdCount > 0) {
        description = `Created ${createdCount} of ${totalToCreate} records. ${totalToCreate - createdCount} still need to be saved. ${description}`
      }

      toast({
        variant: 'destructive',
        title,
        description,
        duration: 8000,
      })
      setIsLoading(false)
      if (totalToCreate > 1 && createdCount > 0) {
        // Some records persisted — close the dialog and reset multi-intake
        // so the carer can see what was saved before deciding whether to
        // re-enter the remaining records.
        setIsOpen(false)
        setIsMultiIntake(false)
        setIntakeCount(2)
      }
      return false
    }

    toast({
      title: isEditMode
        ? 'Animal Updated'
        : totalToCreate > 1
          ? 'Records Created'
          : 'Animal Added',
      description: isEditMode
        ? `${data.name} the ${data.species} has been updated.`
        : totalToCreate > 1
          ? `${totalToCreate} ${data.species} records created with sequential orgAnimalIds.`
          : `${data.name} the ${data.species} has been added.`,
    })

    setIsLoading(false)
    setIsOpen(false)
    setIsMultiIntake(false)
    setIntakeCount(2)
    return true
  }

  const allStatusOptions = [
    // "Admitted" deliberately omitted: this shelter treats admitted and in care
    // as the same state. The ADMITTED enum value remains valid in the database
    // so historical records still load.
    { value: "IN_CARE", label: "In Care" },
    { value: "READY_FOR_RELEASE", label: "Ready for Release" },
    { value: "RELEASED", label: "Released" },
    { value: "DECEASED", label: "Deceased" },
    { value: "TRANSFERRED", label: "Transferred" },
    { value: "PERMANENT_CARE", label: "Permanent Care" }
  ];
  const statusOptions = jurisdiction === 'NSW'
    ? allStatusOptions
    : allStatusOptions.filter(s =>
        // Transfers are recorded on the Transfers tab. Still show the status of
        // an animal that already has it.
        s.value === animalToEdit?.status || (s.value !== 'TRANSFERRED' && s.value !== 'PERMANENT_CARE'));

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit Animal' : 'Add New Animal'}</DialogTitle>
          <DialogDescription>
            {isEditMode ? 'Update the details for this animal.' : "Enter the details for the new animal. Click save when you're done."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-4">
            <FormField
              control={form.control}
              name="orgAnimalId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Animal ID</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Auto-generated or enter manually"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => {
                        field.onChange(e)
                        // If user edits the value, mark as manually set
                        setOrgAnimalIdAutoGenerated(false)
                      }}
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    {orgAnimalIdAutoGenerated
                      ? 'Auto-generated from your organisation template. Edit to override.'
                      : 'Manually set. Leave blank to skip.'}
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="wildlifeVictoriaRef"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Wildlife Victoria reference</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., 00931643" {...field} value={field.value || ''} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    Wildlife Victoria&apos;s own case number. Most animals arrive
                    through WV and are tracked by this reference.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isNSW && (
              <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 space-y-2">
                <FormField
                  control={form.control}
                  name="interOrgTransferReceived"
                  render={({ field }) => (
                    <FormItem className="flex items-start gap-2 space-y-0">
                      <FormControl>
                        <input
                          type="checkbox"
                          checked={field.value ?? false}
                          onChange={(e) => field.onChange(e.target.checked)}
                          className="mt-1"
                        />
                      </FormControl>
                      <div>
                        <FormLabel className="font-medium cursor-pointer">
                          Transferred from another NSW rehab group
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          NSW requires the originating group&apos;s Animal ID to travel with the
                          animal so the annual report doesn&apos;t double-count it. Tick to enter
                          the source ID.
                        </p>
                      </div>
                    </FormItem>
                  )}
                />
                {form.watch('interOrgTransferReceived') && (
                  <FormField
                    control={form.control}
                    name="sourceOrgAnimalId"
                    render={({ field }) => (
                      <FormItem className="pl-6">
                        <FormLabel>Source Animal ID (from transferring group) *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., WIRES-2025-0123"
                            {...field}
                            value={field.value || ''}
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          Emitted in the NSW Detailed Report&apos;s ID Number column instead of
                          this org&apos;s auto-generated ID.
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            )}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Kylie" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {/* Photo Upload */}
            <div className="space-y-2">
              <FormLabel>Photo</FormLabel>
              {photoPreview ? (
                <div className="relative w-full aspect-video rounded-md overflow-hidden border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoPreview} alt="Animal photo preview" className="absolute inset-0 w-full h-full object-cover" />
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon"
                    className="absolute top-2 right-2 h-7 w-7"
                    onClick={handleRemovePhoto}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  className="flex flex-col items-center justify-center w-full aspect-video rounded-md border-2 border-dashed border-muted-foreground/25 cursor-pointer hover:border-muted-foreground/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                  onClick={() => photoInputRef.current?.click()}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); photoInputRef.current?.click() } }}
                >
                  <Camera className="h-8 w-8 text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">{isPreparingPhoto ? 'Getting your photo ready...' : 'Click to upload a photo'}</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">Any size is fine. Big photos are made smaller for you.</p>
                </div>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept={PHOTO_ACCEPT}
                className="hidden"
                onChange={handlePhotoSelect}
              />
              {photoPreview && (
                <Button type="button" variant="outline" size="sm" onClick={() => photoInputRef.current?.click()}>
                  Change Photo
                </Button>
              )}
            </div>

            <FormField
              control={form.control}
              name="species"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Species</FormLabel>
                  <SpeciesCombobox
                    value={field.value}
                    onValueChange={field.onChange}
                    placeholder="Select a species"
                    species={
                      species && species.length > 0
                        ? species.map((s: any) =>
                            typeof s === 'string'
                              ? { name: s }
                              : {
                                  name: s.value || s.label,
                                  scientificName: s.scientificName ?? null,
                                  type: s.type ?? null,
                                }
                          )
                        : [{ name: 'Other' }]
                    }
                    extraOptions={[
                      { value: SPECIES_NOT_LISTED, label: SPECIES_NOT_LISTED },
                    ]}
                    recentSpecies={recentSpecies}
                    // Condition 1 exclusions are Victorian, so this only
                    // applies under the VIC jurisdiction.
                    excludeUnauthorised={isVIC}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            {isVIC && !isEditMode && (
              <ThreatenedSpeciesReminder
                control={form.control}
                species={species}
              />
            )}

            {isVIC && (
              <VicCaseSheetFields
                control={form.control}
                species={form.watch('species')}
              />
            )}

            {isNSW && !isEditMode && (() => {
              const aggregateRisk = isAggregateRiskIntake({
                species: form.watch('species'),
                pouchCondition: form.watch('pouchCondition'),
              });
              return (
                <div
                  className={cn(
                    'rounded-md border p-3 space-y-2',
                    aggregateRisk
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-neutral-200 bg-neutral-50',
                  )}
                >
                  <label className="flex items-start gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isMultiIntake}
                      onChange={(e) => {
                        setIsMultiIntake(e.target.checked);
                        if (!e.target.checked) setIntakeCount(2);
                      }}
                      className="mt-0.5"
                    />
                    <span>
                      <span className={cn('font-medium', aggregateRisk && 'text-amber-900')}>
                        Intaking multiple animals from the same encounter?
                      </span>
                      <span
                        className={cn(
                          'block text-xs',
                          aggregateRisk ? 'text-amber-800' : 'text-muted-foreground',
                        )}
                      >
                        {aggregateRisk
                          ? 'NSW requires one record per individual — clutches, litters, and pouch-young groups must be split into separate Animal records.'
                          : 'Tick to create multiple records at once (clutches, litters, broods). Each gets its own orgAnimalId.'}
                      </span>
                    </span>
                  </label>
                  {isMultiIntake && (
                    <div className="flex items-center gap-2 pl-6">
                      <label htmlFor="intake-count" className="text-sm">
                        Create
                      </label>
                      <input
                        id="intake-count"
                        type="number"
                        min={2}
                        max={50}
                        value={intakeCount}
                        onChange={(e) => {
                          const n = parseInt(e.target.value, 10);
                          if (Number.isFinite(n)) {
                            setIntakeCount(Math.min(50, Math.max(2, n)));
                          }
                        }}
                        className="w-20 rounded border border-neutral-300 px-2 py-1 text-sm"
                      />
                      <span className="text-sm">records</span>
                    </div>
                  )}
                </div>
              );
            })()}

            {form.watch('species') === SPECIES_NOT_LISTED && (
              <FormField
                control={form.control}
                name="speciesNotListedFullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full species name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Petaurus notatus (Krefft's glider)"
                        {...field}
                        value={field.value || ''}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      NSW DCCEEW requires the full species name in the Notes column when a species is not on the official list.
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Sex Field */}
            <FormField
              control={form.control}
              name="sex"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sex</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select sex" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {NSW_SEX.map((v) => (
                        <SelectItem key={v} value={v}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Age Class Field */}
            <FormField
              control={form.control}
              name="ageClass"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Age Class</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select age class" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Neonate">Neonate</SelectItem>
                      <SelectItem value="Juvenile">Juvenile</SelectItem>
                      <SelectItem value="Adult">Adult</SelectItem>
                      <SelectItem value="Geriatric">Geriatric</SelectItem>
                      <SelectItem value="Unknown">Unknown</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Age Field */}
            <FormField
              control={form.control}
              name="age"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Age (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., 6 months, 2 years" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Date of Birth Field */}
            <FormField
              control={form.control}
              name="dateOfBirth"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Date of Birth (optional)</FormLabel>
                  <Popover modal>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value ? (
                            format(field.value, "PPP")
                          ) : (
                            <span>Pick a date</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value || undefined}
                        onSelect={field.onChange}
                        disabled={(date) =>
                          date > new Date() || date < new Date("1900-01-01")
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            
             <FormField
              control={form.control}
              name="carer"
              render={({ field }) => {
                const validCarers = (carers || []).filter((c: any) => c.value);
                // Don't blank the carer while the list is empty: it may still be loading,
                // and saving would then take the animal off its carer.
                return (
                  <FormItem>
                    <FormLabel>Carer</FormLabel>
                    {validCarers.length > 0 ? (
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a carer" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {validCarers.map((c: any) => (
                            <SelectItem key={c.value} value={c.value}>
                              {c.label || c.value}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Alert variant="default" className="border-amber-200 bg-amber-50">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        <AlertDescription className="text-amber-800 text-sm">
                          No eligible carers available. A carer must have a completed profile and be assigned to a species group before they can be assigned to an animal.
                        </AlertDescription>
                      </Alert>
                    )}
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
            <FormField
              control={form.control}
              name="dateFound"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Date Found</FormLabel>
                  <Popover modal>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value ? (
                            format(field.value, "PPP")
                          ) : (
                            <span>Pick a date</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) =>
                          date > new Date() || date < new Date("1900-01-01")
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            {!isEditMode && !isMultiIntake && (
              <IntakeMeasurementFields control={form.control} showWeight={!isNSW} />
            )}
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                   <Select
                    onValueChange={(value) => {
                      field.onChange(value)
                      // Back in care, so an old fate would be wrong on the record sheet.
                      if (value === 'IN_CARE' || value === 'READY_FOR_RELEASE') form.setValue('vicFateCode', '')
                      // Changed their mind: put the saved fate back.
                      else if (value === animalToEdit?.status) form.setValue('vicFateCode', animalToEdit.vicFateCode || '')
                    }}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {statusOptions.map(s => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {form.watch('status') === 'DECEASED' && (
              <FormField
                control={form.control}
                name="dateOfDeath"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Date of death</FormLabel>
                    <Popover modal>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value ?? undefined}
                          // Clicking the chosen day again would blank it; keep it instead.
                          onSelect={(date) => date && field.onChange(date)}
                          disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    {field.value && !(animalToEdit && savedDateOfDeath(animalToEdit)) && (
                      <Button type="button" variant="link" className="h-auto self-start p-0" onClick={() => field.onChange(undefined)}>
                        Clear date
                      </Button>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* NSW-specific fields */}
            {isNSW && (
              <>
                <FormField
                  control={form.control}
                  name="encounterType"
                  render={({ field }) => {
                    const values = NSW_ENCOUNTER_TYPE.map((i) => i.value);
                    const legacy = legacyFallbackOption(field.value, values);
                    return (
                      <FormItem>
                        <FormLabel>Encounter Type (Required for NSW)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select encounter type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {legacy && (
                              <SelectItem value={legacy}>{legacy} (legacy — please reselect)</SelectItem>
                            )}
                            {NSW_ENCOUNTER_TYPE.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
                
                <FormField
                  control={form.control}
                  name="initialWeightGrams"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Initial Weight (grams)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          step="any"
                          min={0}
                          inputMode="decimal"
                          placeholder="e.g., 250 or 5.28" 
                          {...field}
                          value={field.value ?? ''}
                          onChange={e => {
                            const value = e.target.value;
                            field.onChange(value === '' ? undefined : Number(value));
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="animalCondition"
                  render={({ field }) => {
                    const values = NSW_ANIMAL_CONDITION.map((i) => i.value);
                    const legacy = legacyFallbackOption(field.value, values);
                    return (
                      <FormItem>
                        <FormLabel>Animal Condition</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select condition" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {legacy && (
                              <SelectItem value={legacy}>{legacy} (legacy — please reselect)</SelectItem>
                            )}
                            {NSW_ANIMAL_CONDITION.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
                
                <FormField
                  control={form.control}
                  name="pouchCondition"
                  render={({ field }) => {
                    const legacy = legacyFallbackOption(field.value, NSW_POUCH_CONDITION);
                    return (
                      <FormItem>
                        <FormLabel>Pouch Condition (Marsupials only)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select pouch condition" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {legacy && (
                              <SelectItem value={legacy}>{legacy} (legacy — please reselect)</SelectItem>
                            )}
                            {NSW_POUCH_CONDITION.map((v) => (
                              <SelectItem key={v} value={v}>{v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
                
                <FormField
                  control={form.control}
                  name="fate"
                  render={({ field }) => {
                    const values = NSW_FATE.map((i) => i.value);
                    const legacy = legacyFallbackOption(field.value, values);
                    return (
                      <FormItem>
                        <FormLabel>Fate/Outcome (NSW)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select fate/outcome" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {legacy && (
                              <SelectItem value={legacy}>{legacy} (legacy — please reselect)</SelectItem>
                            )}
                            {NSW_FATE.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

              </>
            )}

            {/* Identification markers — universally useful, not NSW-specific */}
            <FormField
              control={form.control}
              name="tagBandColourNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tag / band / nail colour and number</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g., Blue-A12, or right thumb pink"
                      {...field}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />


            {/* Rescue Address Details */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium">Rescue Location Details</h4>
              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="rescueAddress"
                  render={({ field }) => (
                    <FormItem className="col-span-3">
                      <FormLabel>Street Address</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 123 Main Street" {...field} value={field.value || ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rescueSuburb"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Suburb/Town</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Sydney" {...field} value={field.value || ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rescuePostcode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Postcode</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 2000" {...field} value={field.value || ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              {isNSW && (() => {
                const suburb = form.watch('rescueSuburb');
                const postcode = form.watch('rescuePostcode');
                if (!suburb && !postcode) return null;
                const result = validateNswLocation({ suburb, postcode, state: 'NSW' });
                if (result.valid) return null;
                return (
                  <Alert variant="default" className="border-amber-200 bg-amber-50">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-amber-800 text-sm">
                      {result.warning}
                    </AlertDescription>
                  </Alert>
                );
              })()}
            </div>

            
            {/* Show release location fields when status is RELEASED */}
            {form.watch('status') === 'RELEASED' && (
              <div className="space-y-4">
                <h4 className="text-sm font-medium text-green-700">Release Location Details</h4>
                <p className="text-xs text-muted-foreground">
                  When marking an animal as released, the rescue location above will be used as the release location by default. 
                  You can adjust the map pin to set a different release location if needed.
                </p>
                <div className="p-3 bg-green-50 border border-green-200 rounded-md">
                  <p className="text-sm text-green-800">
                    Release location will be automatically captured from the map selection above.
                  </p>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              {isEditMode && animalToEdit && (form.watch('status') === 'IN_CARE' || form.watch('status') === 'READY_FOR_RELEASE') && (
                <Button
                  type="button"
                  variant="default"
                  className="bg-green-600 hover:bg-green-700"
                  disabled={isLoading}
                  onClick={() => {
                    form.handleSubmit(async (data) => {
                      const success = await onSubmit(data);
                      if (!success) return;
                      router.push(`/compliance/release-checklist/new?animalId=${animalToEdit.id}`);
                    }, onInvalid)();
                  }}
                >
                  <Rocket className="mr-2 h-4 w-4" />
                  Release Animal
                </Button>
              )}
              <Button type="submit" disabled={isLoading || isUploadingPhoto || isPreparingPhoto}>
                {(isLoading || isUploadingPhoto) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isUploadingPhoto
                  ? 'Uploading Photo...'
                  : isEditMode
                    ? 'Save Changes'
                    : !isEditMode && isMultiIntake && intakeCount > 1
                      ? `Create ${intakeCount} Records`
                      : 'Save Animal'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
