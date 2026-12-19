"use client";

import { Suspense, useState, useEffect } from 'react';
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
import LocationMap from '@/components/location-map';
import { toast } from '@/lib/toast';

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

  // Default the release location to where the animal was found (DEECA Condition 21:
  // release where found if suitable). Only fills an empty location; never
  // overwrites one the carer picked. Uses the saved rescue coordinates, or looks
  // up the rescue address if none were saved.
  const [foundLocation, setFoundLocation] = useState<typeof releaseLocation>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const selectedAnimal = animals.find(a => a.id === selectedAnimalId);
  useEffect(() => {
    if (!selectedAnimal || releaseLocation) return;
    const a = selectedAnimal;
    const text = a.rescueLocation || [a.rescueAddress, a.rescueSuburb, a.rescuePostcode].filter(Boolean).join(', ');
    if (!text && !a.rescueCoordinates) return;
    let cancelled = false;
    (async () => {
      let lat: number | undefined = a.rescueCoordinates?.lat;
      let lng: number | undefined = a.rescueCoordinates?.lng;
      if (!(Number.isFinite(lat) && Number.isFinite(lng)) && text) {
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=au&q=${encodeURIComponent(text)}`
          );
          const hits = await r.json();
          if (hits?.[0]) {
            lat = parseFloat(hits[0].lat);
            lng = parseFloat(hits[0].lon);
          }
        } catch {
          /* leave it for the carer to pick */
        }
      }
      if (cancelled || !(Number.isFinite(lat) && Number.isFinite(lng))) return;
      const loc = {
        lat: lat as number,
        lng: lng as number,
        address: text,
        streetAddress: a.rescueAddress || undefined,
        suburb: a.rescueSuburb || undefined,
        postcode: a.rescuePostcode || undefined,
      };
      setFoundLocation(loc);
      setReleaseLocation(prev => prev ?? loc);
      setPickerKey(k => k + 1);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAnimal?.id]);
  const releasedAtFoundLocation =
    !!foundLocation &&
    !!releaseLocation &&
    Math.abs(foundLocation.lat - releaseLocation.lat) < 0.0005 &&
    Math.abs(foundLocation.lng - releaseLocation.lng) < 0.0005;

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
    if (!validateForm()) {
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
      const response = await fetch('/api/release-checklists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      
      if (response.ok) {
        // If we came from an animal detail page, complete the release process
        if (urlAnimalId) {
          // Update animal status to RELEASED and save release details including structured address
          await fetch(`/api/animals/${urlAnimalId}`, {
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
              ...(jurisdiction === 'VIC'
                ? releasedAtFoundLocation
                  ? { outcome: 'Released alive at location found', vicFateCode: '80' }
                  : { outcome: 'Released alive, not at location found', vicFateCode: '81' }
                : { outcome: 'Successfully released' }),
              outcomeDate: new Date(releaseDate)
            }),
          });
          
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
              <Select value={selectedAnimalId} onValueChange={setSelectedAnimalId}>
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
                  <div><strong>Date Found:</strong> {new Date(selectedAnimal.dateFound).toISOString().split('T')[0]}</div>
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
              {foundLocation && (
                <p className="text-sm text-muted-foreground">
                  {releasedAtFoundLocation
                    ? 'Set to where the animal was found. Move the pin if you release it somewhere else.'
                    : 'Changed from where the animal was found.'}
                </p>
              )}
              <LocationPicker
                key={pickerKey}
                onLocationChange={setReleaseLocation}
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

            {complianceConfig.distanceRequirements.enforced && (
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
