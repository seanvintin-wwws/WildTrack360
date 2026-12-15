"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import type { Photo } from "@prisma/client";
import { PHOTO_ACCEPT, preparePhotoForUpload, readPreview, readUploadError } from "@/lib/upload-client";

interface ImageUploadDialogProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  onPhotoAdd: (photo: Photo) => void;
  animalId: string;
}

export default function ImageUploadDialog({
  isOpen,
  setIsOpen,
  onPhotoAdd,
  animalId,
}: ImageUploadDialogProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const latestChoice = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);
  const { toast } = useToast();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    const turn = ++latestChoice.current;
    setSelectedFile(null);
    setPreview(null);
    setIsPreparing(true);
    try {
      const ready = await preparePhotoForUpload(file);
      const image = await readPreview(ready);
      if (turn !== latestChoice.current) return;
      setSelectedFile(ready);
      setPreview(image);
    } catch (error) {
      if (turn !== latestChoice.current) return;
      input.value = "";
      toast({
        title: "Photo not added",
        description: error instanceof Error ? error.message : "Please try another photo.",
        variant: "destructive",
      });
    } finally {
      if (turn === latestChoice.current) setIsPreparing(false);
    }
  };

  const resetForm = () => {
    latestChoice.current++;
    setIsPreparing(false);
    setPreview(null);
    setSelectedFile(null);
    setDescription("");
    formRef.current?.reset();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!selectedFile || !description) {
      toast({
        title: "Incomplete Information",
        description: "Please select a photo and add a description.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("animalId", animalId);
      formData.append("description", description);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(await readUploadError(response, "Upload failed. Please try again."));
      }

      const photo: Photo = await response.json();
      onPhotoAdd(photo);

      toast({
        title: "Photo Uploaded",
        description: "The photo has been uploaded and added to the gallery.",
      });

      setIsOpen(false);
      resetForm();
    } catch (error) {
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!isUploading) {
        setIsOpen(open);
        if (!open) resetForm();
      }
    }}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add New Photo</DialogTitle>
          <DialogDescription>
            Upload an image and add a description.
          </DialogDescription>
        </DialogHeader>
        <form ref={formRef} onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid w-full max-w-sm items-center gap-1.5">
            <Label htmlFor="picture">Picture</Label>
            <Input
              id="picture"
              type="file"
              accept={PHOTO_ACCEPT}
              onChange={handleFileChange}
              disabled={isUploading}
              required
            />
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {isPreparing ? "Getting your photo ready..." : "Any size is fine. Big photos are made smaller for you."}
            </p>
          </div>

          {preview && (
            <div className="relative w-full aspect-video rounded-md overflow-hidden border">
              <Image src={preview} alt="Image preview" fill className="object-cover" data-ai-hint="animal" />
            </div>
          )}

          <div className="grid w-full gap-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              placeholder="A brief description of the photo..."
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              disabled={isUploading}
              required
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setIsOpen(false)} disabled={isUploading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isUploading || isPreparing}>
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : isPreparing ? (
                "Getting ready..."
              ) : (
                "Save Photo"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
