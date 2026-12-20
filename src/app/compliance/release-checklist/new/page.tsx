"use client";

import { Suspense, useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Save, MapPin, Calendar, CheckCircle } from "lucide-react";
import Link from "next/link";
import { useOrganization, useUser } from '@/lib/clerk-client';
import { getCurrentJurisdiction } from '@/lib/config';
import { getJurisdictionComplianceConfig, isFormRequired } from '@/lib/compliance-rules';
import { LocationPicker } from '@/components/location-picker';
import { distanceMetres } from '@/lib/release-clearance';
import LocationMap from '@/components/location-map';
import { toast } from '@/lib/toast';
import { vicIsoDate } from '@/lib/vic-date';

/** Today's date as yyyy-mm-dd in the browser's own time zone (not UTC). */
function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function NewReleaseChecklistForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jurisdiction = getCurrentJurisdiction();
  const complianceConfig = getJurisdictionComplianceConfig(jurisdiction);
  const { organization } = useOrganization();
  const { user } = useUser();
  const clearance = complianceConfig.vetRequirements.clearance;
  const [animals, setAnimals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Get animalId from URL parameters if provided
  const urlAnimalId = searchParams.get('animalId');

  // Form state with validation
  const [selectedAnimalId, setSelectedAnimalId] = useState<string>(urlAnimalId || '');
  const selectedAnimalIdRef = useRef(selectedAnimalId);
  selectedAnimalIdRef.current = selectedAnimalId;
  const [releaseDate, setReleaseDate] = useState<string>('');
  const [releaseLocation, setReleaseLocation] = useState<{
    lat: number;
    lng: number;
    address: string;
    streetAddress?: string;
    suburb?: string;
    postcode?: string;
    state?: string;
  } | null>(null);
  const [within10km, setWithin10km] = useState<boolean>(false);
  const [fitnessIndicators, setFitnessIndicators] = useState<string[]>([]);
  const [releaseType, setReleaseType] = useState<'Hard' | 'Soft' | 'Passive'>('Hard');
  const [vetSignOff, setVetSignOff] = useState<{
    name: string;
    signature: string;
    date: string;
    clearedBy?: string;
  }>({
    name: '',
    signature: '',
    date: '',
    clearedBy: undefined,
  });

  // Fill in the clearance defaults once they're known. The jurisdiction (and so
  // `clearance`) and the logged-in user both load after the first render, so the
  // initial state can't rely on them. Never overwrite anything already entered.
  const defaultRole = clearance?.roles[0];
  useEffect(() => {
    if (!defaultRole) return;
    const fullName = user ? user.fullName || [user.firstName, user.lastName].filter(Boolean).join(' ') : '';
    setVetSignOff(prev => ({
      ...prev,
      clearedBy: prev.clearedBy || defaultRole,
      date: prev.date || todayLocal(),
      name: prev.name || fullName,
    }));
  }, [defaultRole, user]);
  const [notes, setNotes] = useState<string>('');

  // Validation errors
  const [errors, setErrors] = useState<{
    selectedAnimalId?: string;
    releaseDate?: string;
    releaseLocation?: string;
    fitnessIndicators?: string;
    vetSignOff?: {
      name?: string;
      signature?: string;
      date?: string;
      clearedBy?: string;
    };
  }>({});

  useEffect(() => {
    const loadAnimals = async () => {
      try {
        if (!organization) return;
        const orgId = organization.id;
        const animalsData = await fetch(`/api/animals?orgId=${orgId}`).then(r => r.json());
        // Filter for animals that are suitable for release based on enum statuses
        // If we have a specific animal ID from URL, include it regardless of status
        const availableAnimals = animalsData.filter((animal: any) =>
          (animal.id === urlAnimalId) ||
          ((animal.status === 'IN_CARE' || animal.status === 'READY_FOR_RELEASE') &&
          animal.species &&
          animal.name)
        );
        setAnimals(availableAnimals);
        
        // If we have an animal ID from URL, set it as selected
        if (urlAnimalId && !selectedAnimalId) {
          setSelectedAnimalId(urlAnimalId);
        }
      } catch (error) {
        console.error('Error loading animals:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAnimals();
  }, [organization, urlAnimalId]);

  const fitnessCriteria = complianceConfig.fitnessCriteria;
  const fitnessOptions = fitnessCriteria?.items ?? [
    'Good body condition',
    'Normal behavior',
    'Adequate weight',
    'No visible injuries',
    'Proper feeding response',
    'Good mobility',
    'Normal social behavior',
    'Appropriate fear response'
  ];

  const allFitnessTicked = fitnessOptions.every(o => fitnessIndicators.includes(o));
  const toggleAllFitness = () => setFitnessIndicators(allFitnessTicked ? [] : [...fitnessOptions]);

  const handleFitnessToggle = (indicator: string) => {
    setFitnessIndicators(prev => 
      prev.includes(indicator) 
        ? prev.filter(i => i !== indicator)
        : [...prev, indicator]
    );
  };

  // VIC: default the release location to where the animal was found (DEECA
  // Condition 21: release where found if suitable). Only the animal's SAVED map
  // coordinates are used automatically. If none were saved, the carer can press
  // "Use where it was found" to look up the rescue address on the map (the
  // address is only sent to the map service when they press it).
  const isVic = jurisdiction === 'VIC';
  const selectedAnimal = animals.find(a => a.id === selectedAnimalId);
  const [releaseLocationIsAuto, setReleaseLocationIsAuto] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  const [lookingUpFound, setLookingUpFound] = useState(false);
  const [foundLookupFailed, setFoundLookupFailed] = useState(false);
  // VIC: whether the animal was released where it was found (DEECA fate 80 or 81).
  const [releasedWhereFound, setReleasedWhereFound] = useState<'yes' | 'no'>('yes');
  // Guards against a late map result landing on the wrong animal or picker.
  const lookupSeq = useRef(0);
  const pickerKeyRef = useRef(0);
  // Once the checklist is saved, a retry only finishes the animal's release.
  // Once the checklist is saved, a retry reuses exactly what was saved (so the
  // checklist and the animal's record can't disagree) and skips finished steps.
  const savedRelease = useRef<null | {
    loc: NonNullable<typeof releaseLocation>;
    releaseDate: string;
    releasedWhereFound: 'yes' | 'no';
    notes: string;
    animalDone: boolean;
  }>(null);
  // Where the animal was found (saved coordinates or a looked-up address), used
  // to tell whether a moved pin is still "where it was found".
  const foundRef = useRef<{ lat: number; lng: number } | null>(null);
  // The last spot the carer picked on the map (a ref, so late callbacks see it).
  const lastPinRef = useRef<{ lat: number; lng: number } | null>(null);

  const rescueText = (a: any) =>
    a?.rescueLocation || [a?.rescueAddress, a?.rescueSuburb, a?.rescuePostcode].filter(Boolean).join(', ');
  const foundLocationFor = (a: any, lat: number, lng: number) => ({
    lat,
    lng,
    address: rescueText(a) || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    streetAddress: a?.rescueAddress || undefined,
    suburb: a?.rescueSuburb || undefined,
    postcode: a?.rescuePostcode || undefined,
  });
  const savedFoundCoords = (a: any): { lat: number; lng: number } | null => {
    const c = a?.rescueCoordinates;
    return c && Number.isFinite(c.lat) && Number.isFinite(c.lng) ? { lat: c.lat, lng: c.lng } : null;
  };

  useEffect(() => {
    setFoundLookupFailed(false);
    lookupSeq.current += 1; // a different animal: ignore any lookup still running
    if (!isVic || !selectedAnimal) return;
    // A different animal: never carry the previous animal's spot across.
    const c = savedFoundCoords(selectedAnimal);
    foundRef.current = c;
    lastPinRef.current = null;
    if (c) {
      setReleaseLocation(foundLocationFor(selectedAnimal, c.lat, c.lng));
      setReleaseLocationIsAuto(true);
    } else {
      setReleaseLocation(null);
      setReleaseLocationIsAuto(false);
    }
    setReleasedWhereFound('yes');
    pickerKeyRef.current += 1;
    setPickerKey(pickerKeyRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVic, selectedAnimal?.id]);

  const useFoundLocation = async () => {
    if (!selectedAnimal) return;
    setFoundLookupFailed(false);
    const seq = ++lookupSeq.current;
    const animalId = selectedAnimal.id;
    const c = savedFoundCoords(selectedAnimal);
    let loc = c ? foundLocationFor(selectedAnimal, c.lat, c.lng) : null;
    if (!loc && rescueText(selectedAnimal)) {
      setLookingUpFound(true);
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=au&q=${encodeURIComponent(rescueText(selectedAnimal))}`
        );
        const hits = await r.json();
        if (hits?.[0]) loc = foundLocationFor(selectedAnimal, parseFloat(hits[0].lat), parseFloat(hits[0].lon));
      } catch {
        /* handled below */
      } finally {
        setLookingUpFound(false);
      }
    }
    // The carer changed animal or picked a spot while we were looking it up.
    if (seq !== lookupSeq.current || animalId !== selectedAnimalIdRef.current) return;
    if (!loc) {
      setFoundLookupFailed(true);
      return;
    }
    foundRef.current = { lat: loc.lat, lng: loc.lng };
    lastPinRef.current = null;
    setReleaseLocation(loc);
    setReleaseLocationIsAuto(true);
    setReleasedWhereFound('yes');
    pickerKeyRef.current += 1;
    setPickerKey(pickerKeyRef.current);
  };

  const onPickLocation = (loc: typeof releaseLocation, fromPickerKey: number) => {
    // Ignore a late answer from a map that has since been replaced.
    if (fromPickerKey !== pickerKeyRef.current) return;
    lookupSeq.current += 1; // the carer's own pick wins over any lookup still running
    // The map reports a pin twice: straight away, then again with its address.
    // Only a new spot resets the answer, so a Yes/No the carer chose in between stays.
    const prev = lastPinRef.current;
    const samePin = !!prev && !!loc && prev.lat === loc.lat && prev.lng === loc.lng;
    lastPinRef.current = loc ? { lat: loc.lat, lng: loc.lng } : null;
    setReleaseLocation(loc);
    setReleaseLocationIsAuto(false);
    // Pin within 100 m of where it was found: fate 80. Anywhere else: fate 81.
    // The carer can still change the answer by hand afterwards.
    if (isVic && loc && !samePin) {
      const found = foundRef.current;
      setReleasedWhereFound(found && distanceMetres(found, loc) <= 100 ? 'yes' : 'no');
    }
  };

  const validateForm = () => {
    const newErrors: typeof errors = {};

    if (!selectedAnimalId) {
      newErrors.selectedAnimalId = 'Please select an animal';
    }

    if (!releaseDate) {
      newErrors.releaseDate = 'Release date is required';
    }

    if (!releaseLocation) {
      newErrors.releaseLocation = 'Release location is required';
    }

    if (fitnessIndicators.length === 0) {
      newErrors.fitnessIndicators = 'At least one fitness indicator must be selected';
    }

    if (clearance) {
      if (!vetSignOff.clearedBy) {
        newErrors.vetSignOff = { ...newErrors.vetSignOff, clearedBy: 'Choose who cleared the animal' };
      }
      if (!vetSignOff.name.trim()) {
        newErrors.vetSignOff = { ...newErrors.vetSignOff, name: 'Name is required' };
      }
      if (!vetSignOff.date) {
        newErrors.vetSignOff = { ...newErrors.vetSignOff, date: 'Date is required' };
      }
    } else if (complianceConfig.vetRequirements.signOffRequired) {
      if (!vetSignOff.name) {
        newErrors.vetSignOff = { ...newErrors.vetSignOff, name: 'Veterinarian name is required' };
      }
      if (!vetSignOff.signature) {
        newErrors.vetSignOff = { ...newErrors.vetSignOff, signature: 'Signature is required' };
      }
      if (!vetSignOff.date) {
        newErrors.vetSignOff = { ...newErrors.vetSignOff, date: 'Date is required' };
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    // A retry finishes the release from the saved checklist, so the live fields
    // don't need checking again (only the first save checks them).
    if (!savedRelease.current && !validateForm()) {
      return;
    }

    setSaving(true);
    try {
      const body = {
        animalId: selectedAnimalId,
        releaseDate,
        releaseLocation: releaseLocation!.address,
        releaseCoordinates: { lat: releaseLocation!.lat, lng: releaseLocation!.lng },
        within10km,
        fitnessIndicators,
        releaseType: releaseType.toUpperCase(),
        vetSignOff: clearance
          ? { clearedBy: vetSignOff.clearedBy, name: vetSignOff.name.trim(), date: vetSignOff.date }
          : complianceConfig.vetRequirements.signOffRequired
            ? vetSignOff
            : null,
        notes,
      };
      // If an earlier attempt saved the checklist but not the animal, don't save
      // it twice, and finish the release with exactly what was saved.
      let checklistOk = !!savedRelease.current;
      if (!checklistOk) {
        const response = await fetch('/api/release-checklists', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (response.ok) {
          savedRelease.current = {
            loc: releaseLocation!,
            releaseDate,
            releasedWhereFound,
            notes,
            animalDone: false,
          };
          checklistOk = true;
        }
      }

      if (checklistOk) {
        const saved = savedRelease.current!;
        // If we came from an animal detail page, complete the release process
        if (urlAnimalId) {
          const releaseLocation = saved.loc;
          const releaseDate = saved.releaseDate;
          const releasedWhereFound = saved.releasedWhereFound;
          const notes = saved.notes;
          // Update animal status to RELEASED and save release details including structured address
          const animalResponse = saved.animalDone ? { ok: true } : await fetch(`/api/animals/${urlAnimalId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: 'RELEASED',
              dateReleased: new Date(releaseDate),
              releaseLocation: releaseLocation!.address,
              releaseCoordinates: { lat: releaseLocation!.lat, lng: releaseLocation!.lng },
              // Auto-populate structured address fields from map selection
              releaseAddress: releaseLocation!.streetAddress || '',
              releaseSuburb: releaseLocation!.suburb || '',
              releasePostcode: releaseLocation!.postcode || '',
              releaseNotes: notes || 'Released after completing checklist',
              ...(isVic
                ? releasedWhereFound === 'yes'
                  ? { outcome: 'Released alive at location found', vicFateCode: '80' }
                  : { outcome: 'Released alive, not at location found', vicFateCode: '81' }
                : { outcome: 'Successfully released' }),
              outcomeDate: new Date(releaseDate)
            }),
          });
          if (!animalResponse.ok) {
            toast.error(
              "The checklist was saved, but the animal's release wasn't recorded. Press save again to finish it with the details already saved (the checklist won't be saved twice)."
            );
            return;
          }
          saved.animalDone = true;

          // Create a release record to track in the timeline
          await fetch('/api/records', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              animalId: urlAnimalId,
              type: 'RELEASE',
              date: releaseDate,
              description: `Animal released at ${releaseLocation!.address}`,
              location: releaseLocation!.address,
              notes: notes || 'Released after completing compliance checklist'
            }),
          });
          
          // Redirect back to the animal detail page
          router.push(`/animals/${urlAnimalId}`);
        } else {
          router.push('/compliance/release-checklist');
        }
      } else {
        throw new Error('Failed to save release checklist');
      }
    } catch (error) {
      console.error('Error saving release checklist:', error);
      toast.error("We couldn't save the release checklist. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-4 sm:p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading animals...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/compliance/release-checklist">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Release Checklists
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold">New Release Checklist</h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Create a new release checklist for {jurisdiction}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            {jurisdiction} Jurisdiction
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Animal Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              Animal Selection
            </CardTitle>
            <CardDescription>
              Select the animal to be released
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="animal">Animal *</Label>
              <Select value={selectedAnimalId} onValueChange={setSelectedAnimalId} disabled={!!urlAnimalId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select an animal" />
                </SelectTrigger>
                <SelectContent>
                  {animals.map(animal => (
                    <SelectItem key={animal.id} value={animal.id}>
                      {animal.name} ({animal.species})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.selectedAnimalId && (
                <p className="text-sm text-red-600">{errors.selectedAnimalId}</p>
              )}
            </div>

            {selectedAnimal && (
              <div className="p-4 bg-muted rounded-lg">
                <h4 className="font-semibold mb-2">Selected Animal Details</h4>
                <div className="space-y-1 text-sm">
                  <div><strong>Name:</strong> {selectedAnimal.name}</div>
                  <div><strong>Species:</strong> {selectedAnimal.species}</div>
                  <div><strong>Date Found:</strong> {vicIsoDate(selectedAnimal.dateFound)}</div>
                  <div><strong>Status:</strong> {selectedAnimal.status}</div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Release Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Release Details
            </CardTitle>
            <CardDescription>
              Information about the release location and date
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="releaseDate">Release Date *</Label>
              <Input
                id="releaseDate"
                type="date"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
              />
              {errors.releaseDate && (
                <p className="text-sm text-red-600">{errors.releaseDate}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Release Location *</Label>
              {isVic && selectedAnimal && (
                <div className="space-y-2">
                  {releaseLocationIsAuto ? (
                    <p className="text-sm text-muted-foreground">
                      Set to where the animal was found. Move the pin if you release it somewhere else.
                    </p>
                  ) : (
                    (savedFoundCoords(selectedAnimal) || rescueText(selectedAnimal)) && (
                      <Button type="button" variant="outline" onClick={useFoundLocation} disabled={lookingUpFound}>
                        <MapPin className="mr-2 h-4 w-4" />
                        {lookingUpFound ? 'Finding it on the map…' : 'Use where it was found'}
                      </Button>
                    )
                  )}
                  {foundLookupFailed && (
                    <p className="text-sm text-amber-700">
                      Couldn&apos;t find the rescue address on the map. Please pick the release spot on the map.
                    </p>
                  )}
                </div>
              )}
              <LocationPicker
                key={pickerKey}
                onLocationChange={(loc) => onPickLocation(loc, pickerKey)}
                initialLocation={releaseLocation || undefined}
              />
              {errors.releaseLocation && (
                <p className="text-sm text-red-600">{errors.releaseLocation}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="releaseType">Release Type</Label>
              <Select value={releaseType} onValueChange={(value: 'Hard' | 'Soft' | 'Passive') => setReleaseType(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Hard">Hard Release</SelectItem>
                  <SelectItem value="Soft">Soft Release</SelectItem>
                  <SelectItem value="Passive">Passive Release</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Only asked when the checklist completes the animal's release (opened
                from the animal's page): that is when the fate code is recorded. */}
            {isVic && urlAnimalId && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Released where it was found? *</legend>
                <div className="flex gap-3">
                  {(['yes', 'no'] as const).map((v) => (
                    <label key={v} className="flex items-center gap-2 rounded-md border px-4 py-2 text-base cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                      <input
                        type="radio"
                        name="releasedWhereFound"
                        value={v}
                        checked={releasedWhereFound === v}
                        onChange={() => setReleasedWhereFound(v)}
                        className="h-5 w-5 accent-primary"
                      />
                      {v === 'yes' ? 'Yes' : 'No, somewhere else'}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  DEECA fate code {releasedWhereFound === 'yes' ? '80 (released alive at location found)' : '81 (released alive, not at location found)'}.
                </p>
              </fieldset>
            )}

            {!isVic && complianceConfig.distanceRequirements.enforced && (
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="within10km"
                  checked={within10km}
                  onCheckedChange={(checked) => setWithin10km(checked as boolean)}
                />
                <Label htmlFor="within10km">
                  Release site is at least {complianceConfig.distanceRequirements.releaseDistance}km from capture location
                </Label>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Map Preview (shows rescue point from selected animal and chosen release point) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Location Map</CardTitle>
            <CardDescription>Rescue and selected release locations</CardDescription>
          </CardHeader>
          <CardContent>
            <LocationMap
              rescueLocation={((): { lat: number; lng: number; address: string } | undefined => {
                const a = selectedAnimal;
                if (!a) return undefined;
                const rc = (a.rescueCoordinates as any) as { lat?: number; lng?: number } | null;
                if (rc && typeof rc.lat === 'number' && typeof rc.lng === 'number') {
                  return { lat: rc.lat, lng: rc.lng, address: a.rescueLocation || 'Rescue location' };
                }
                return undefined;
              })()}
              releaseLocation={releaseLocation ? { lat: releaseLocation.lat, lng: releaseLocation.lng, address: releaseLocation.address } : undefined}
              animalName={selectedAnimal ? selectedAnimal.name : 'Animal'}
            />
          </CardContent>
        </Card>

        {/* Fitness Assessment */}
        <Card>
          <CardHeader>
            <CardTitle>{fitnessCriteria ? 'Ready for release' : 'Fitness Assessment'}</CardTitle>
            <CardDescription>
              {fitnessCriteria
                ? `DEECA says wildlife is ready for release when it meets these (${fitnessCriteria.source}). Tick those that apply.`
                : 'Check all fitness indicators that apply'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center space-x-2 rounded-md border bg-muted/40 p-3">
              <Checkbox id="fitness-all" checked={allFitnessTicked} onCheckedChange={toggleAllFitness} />
              <Label htmlFor="fitness-all" className="text-base font-medium">
                Tick all
              </Label>
            </div>
            {fitnessOptions.map(option => (
              <div key={option} className="flex items-center space-x-2">
                <Checkbox
                  id={option}
                  checked={fitnessIndicators.includes(option)}
                  onCheckedChange={() => handleFitnessToggle(option)}
                />
                <Label htmlFor={option} className="text-sm">{option}</Label>
              </div>
            ))}
            {errors.fitnessIndicators && (
              <p className="text-sm text-red-600">{errors.fitnessIndicators}</p>
            )}
          </CardContent>
        </Card>

        {clearance ? (
          <Card>
            <CardHeader>
              <CardTitle>{clearance.title}</CardTitle>
              <CardDescription>{clearance.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Cleared by *</legend>
                {clearance.roles.map((role) => (
                  <label key={role} className="flex items-center gap-3 rounded-md border p-3 text-base cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                    <input
                      type="radio"
                      name="clearedBy"
                      value={role}
                      checked={vetSignOff.clearedBy === role}
                      onChange={() => setVetSignOff(prev => ({ ...prev, clearedBy: role }))}
                      className="h-5 w-5 accent-primary"
                    />
                    {role}
                  </label>
                ))}
                {errors.vetSignOff?.clearedBy && (
                  <p className="text-sm text-red-600">{errors.vetSignOff.clearedBy}</p>
                )}
              </fieldset>

              <div className="space-y-2">
                <Label htmlFor="clearanceName">Name of the person who cleared it *</Label>
                <Input
                  id="clearanceName"
                  value={vetSignOff.name}
                  onChange={(e) => setVetSignOff(prev => ({ ...prev, name: e.target.value }))}
                />
                {errors.vetSignOff?.name && (
                  <p className="text-sm text-red-600">{errors.vetSignOff.name}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="clearanceDate">Date cleared *</Label>
                <Input
                  id="clearanceDate"
                  type="date"
                  value={vetSignOff.date}
                  onChange={(e) => setVetSignOff(prev => ({ ...prev, date: e.target.value }))}
                />
                {errors.vetSignOff?.date && (
                  <p className="text-sm text-red-600">{errors.vetSignOff.date}</p>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          /* Veterinary Sign-off for jurisdictions that require a vet (optional unless required) */
          <Card>
            <CardHeader>
              <CardTitle>Veterinary Sign-off</CardTitle>
              <CardDescription>
                {complianceConfig.vetRequirements.signOffRequired
                  ? `Required for ${jurisdiction} releases`
                  : `Optional for ${jurisdiction} releases`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="vetName">Veterinarian Name{complianceConfig.vetRequirements.signOffRequired ? ' *' : ' (optional)'} </Label>
                <Input
                  id="vetName"
                  placeholder="Enter veterinarian name"
                  value={vetSignOff.name}
                  onChange={(e) => setVetSignOff(prev => ({ ...prev, name: e.target.value }))}
                />
                {errors.vetSignOff?.name && (
                  <p className="text-sm text-red-600">{errors.vetSignOff.name}</p>
                )}
              </div>
  
              <div className="space-y-2">
                <Label htmlFor="vetSignature">Signature{complianceConfig.vetRequirements.signOffRequired ? ' *' : ' (optional)'} </Label>
                <Input
                  id="vetSignature"
                  placeholder="Enter signature or initials"
                  value={vetSignOff.signature}
                  onChange={(e) => setVetSignOff(prev => ({ ...prev, signature: e.target.value }))}
                />
                {errors.vetSignOff?.signature && (
                  <p className="text-sm text-red-600">{errors.vetSignOff.signature}</p>
                )}
              </div>
  
              <div className="space-y-2">
                <Label htmlFor="vetDate">Date{complianceConfig.vetRequirements.signOffRequired ? ' *' : ' (optional)'} </Label>
                <Input
                  id="vetDate"
                  type="date"
                  value={vetSignOff.date}
                  onChange={(e) => setVetSignOff(prev => ({ ...prev, date: e.target.value }))}
                />
                {errors.vetSignOff?.date && (
                  <p className="text-sm text-red-600">{errors.vetSignOff.date}</p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Notes */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Additional Notes</CardTitle>
            <CardDescription>
              Any additional information about the release
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Enter any additional notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-end gap-4">
        <Button asChild variant="outline">
          <Link href="/compliance/release-checklist">
            Cancel
          </Link>
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? 'Saving...' : 'Save Release Checklist'}
        </Button>
      </div>
    </div>
  );
}

// Loading component for Suspense fallback
function LoadingForm() {
  return (
    <div className="container mx-auto px-4 sm:px-6 py-8">
      <div className="animate-pulse">
        <div className="h-8 w-64 bg-gray-200 rounded mb-4"></div>
        <div className="h-4 w-96 bg-gray-200 rounded mb-8"></div>
        <Card>
          <CardHeader>
            <div className="h-6 w-48 bg-gray-200 rounded"></div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-10 bg-gray-200 rounded"></div>
            <div className="h-10 bg-gray-200 rounded"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Main exported component with Suspense wrapper
export default function NewReleaseChecklistPage() {
  return (
    <Suspense fallback={<LoadingForm />}>
      <NewReleaseChecklistForm />
    </Suspense>
  );
}
