"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Mail } from "lucide-react";
import type { Animal } from "@prisma/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { draftDeecaEmail, mailtoLink, notifiedWithoutDate, threatenedMatchForAnimal } from "@/lib/deeca-notification";
import { formatVicDate, vicIsoDate } from "@/lib/vic-date";

/** Condition 13: tell DEECA about a threatened animal, and keep the date it was done. */
export function DeecaNotificationCard({
  animal,
  shelterName,
  canEdit,
  onSaved,
}: {
  animal: Animal;
  shelterName?: string;
  canEdit: boolean;
  onSaved: (updated: Partial<Animal>) => void;
}) {
  const { toast } = useToast();
  const [day, setDay] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const match = threatenedMatchForAnimal(animal);
  if (!match) return null;

  const email = draftDeecaEmail(animal, match, shelterName);

  const save = async (value: string | null) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/animals/${animal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deecaNotifiedAt: value }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || "Please try again.");
      onSaved({ deecaNotifiedAt: result.deecaNotifiedAt });
      setEditing(false);
      toast({ title: value ? "DEECA notified date saved" : "DEECA notified date removed" });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Not saved",
        description: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${email.subject}\n\n${email.body}`);
      toast({ title: "Email text copied" });
    } catch {
      toast({ variant: "destructive", title: "Could not copy the text" });
    }
  };

  if ((animal.deecaNotifiedAt || notifiedWithoutDate(animal.notes)) && !editing) {
    return (
      <Alert role="status" className="mb-8 border-green-300 bg-green-50">
        <CheckCircle2 className="h-5 w-5 text-green-700" />
        <AlertDescription className="flex flex-wrap items-center gap-3 text-base text-green-900">
          <span className="font-semibold">
            DEECA notified{animal.deecaNotifiedAt ? ` ${formatVicDate(animal.deecaNotifiedAt)}` : ", date not recorded"}
          </span>
          {canEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDay(animal.deecaNotifiedAt ? vicIsoDate(animal.deecaNotifiedAt) : "");
                setEditing(true);
              }}
            >
              {animal.deecaNotifiedAt ? "Change" : "Add date"}
            </Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  const listed = match.taxa.map((t) => `${t.name} (${t.status})`).join(", ");
  return (
    <Alert role="status" className="mb-8 border-amber-300 bg-amber-50">
      <AlertTriangle className="h-5 w-5 text-amber-700" />
      <AlertDescription className="space-y-3 text-base text-amber-900">
        <div>
          <p className="font-semibold">
            {match.certain ? "Threatened species: tell DEECA within 48 hours" : "This could be a threatened species"}
          </p>
          <p>
            {match.certain ? "On" : "Some are on"} Victoria&apos;s threatened list: {listed}.
            {!match.certain && " If it is one of these, tell DEECA within 48 hours."} Foster carers: tell your shelter
            straight away.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href={mailtoLink(email)}>
              <Mail className="mr-2 h-4 w-4" /> Draft DEECA email
            </a>
          </Button>
          <Button variant="outline" onClick={copy}>
            <Copy className="mr-2 h-4 w-4" /> Copy email text
          </Button>
        </div>
        <p>Add your local Authorised Officer&apos;s address, check the details, then send it.</p>
        {canEdit && (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label htmlFor="deeca-notified">Date DEECA was notified</Label>
              <Input
                id="deeca-notified"
                type="date"
                className="w-48 bg-white"
                min={vicIsoDate(animal.dateFound)}
                max={vicIsoDate()}
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </div>
            <Button variant="outline" disabled={saving || !day} onClick={() => save(day)}>
              Save date
            </Button>
            {editing && (
              <>
                {animal.deecaNotifiedAt && (
                  <Button variant="outline" disabled={saving} onClick={() => save(null)}>
                    Remove date
                  </Button>
                )}
                <Button variant="ghost" disabled={saving} onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </>
            )}
            {!editing && (
              <p className="w-full text-sm">
                Already told DEECA but don&apos;t have the date? Write &quot;DEECA notified, date not recorded&quot; in the
                animal&apos;s notes and this warning will clear.
              </p>
            )}
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
}
