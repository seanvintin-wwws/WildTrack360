"use client";

// Address finder using OpenStreetMap (free). OpenStreetMap doesn't allow
// search-as-you-type, so the carer types the address and presses Find (or Enter),
// then picks the right match from the list.

import { useState, useEffect, useRef, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Search } from "lucide-react";
import { searchAddress, type GeocodeResult } from "@/lib/geocode";

export interface AddressDetails {
  formattedAddress: string;
  streetAddress: string;
  suburb: string;
  state: string;
  postcode: string;
  coordinates?: { lat: number; lng: number };
}

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (details: AddressDetails) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function toAddressDetails(r: GeocodeResult): AddressDetails {
  return {
    formattedAddress: r.formatted,
    streetAddress: r.streetAddress,
    suburb: r.suburb,
    state: r.state,
    postcode: r.postcode,
    coordinates: { lat: r.lat, lng: r.lng },
  };
}

export function AddressAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder = "Type an address, then press Find",
  disabled = false,
}: AddressAutocompleteProps) {
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const searchSeq = useRef(0);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const runSearch = useCallback(async () => {
    const q = value.trim();
    if (q.length < 3) {
      setResults([]);
      setShowDropdown(false);
      setMessage("Type at least 3 letters of the address.");
      return;
    }
    const seq = ++searchSeq.current;
    setSearching(true);
    setMessage(null);
    try {
      const found = await searchAddress(q);
      if (seq !== searchSeq.current) return;
      setResults(found);
      setShowDropdown(found.length > 0);
      if (found.length === 0) setMessage("No matches. Try adding the suburb or postcode.");
    } catch {
      if (seq !== searchSeq.current) return;
      setMessage("The address search isn't working right now. Please type the address in by hand.");
    } finally {
      if (seq === searchSeq.current) setSearching(false);
    }
  }, [value]);

  const selectResult = useCallback(
    (r: GeocodeResult) => {
      searchSeq.current += 1; // ignore any search still running
      setSearching(false);
      setShowDropdown(false);
      setResults([]);
      onSelect(toAddressDetails(r));
    },
    [onSelect]
  );

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setMessage(null);
            // The text changed, so old matches (and any search still running) no longer apply.
            searchSeq.current += 1;
            setResults([]);
            setShowDropdown(false);
            setSearching(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // find the address, don't submit the whole form
              if (!searching) runSearch();
            }
          }}
          onFocus={() => {
            if (results.length > 0) setShowDropdown(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          data-form-type="other"
          data-lpignore="true"
          name="address-lookup-field"
          disabled={disabled}
        />
        <Button type="button" variant="outline" onClick={runSearch} disabled={disabled || searching}>
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          <span className="ml-1">Find</span>
        </Button>
      </div>
      {message && <p className="mt-1 text-xs text-muted-foreground">{message}</p>}
      {showDropdown && results.length > 0 && (
        <div className="absolute z-[9999] mt-1 w-full rounded-md border bg-popover shadow-lg">
          <div className="max-h-60 overflow-y-auto">
            {results.map((r, i) => (
              <button
                key={`${r.lat},${r.lng},${i}`}
                type="button"
                className="w-full px-3 py-2 text-sm text-left hover:bg-accent transition-colors border-b last:border-b-0"
                onClick={() => selectResult(r)}
              >
                {r.formatted}
              </button>
            ))}
          </div>
          <div className="px-3 py-1 text-[10px] text-muted-foreground text-right border-t">
            Addresses © OpenStreetMap contributors
          </div>
        </div>
      )}
    </div>
  );
}
