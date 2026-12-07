"use client";
import { ImagePlus, Trash2 } from "lucide-react";
import { useRef } from "react";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

const MAX_BYTES = 1024 * 1024;

/** Reads an image file into a base64 data URL (≤ 1 MB). */
export function ImageUpload({
  value,
  onChange,
  name,
  shape = "circle",
}: {
  value: string;
  onChange: (dataUrl: string) => void;
  name: string;
  shape?: "circle" | "square";
}) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const onFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");
    if (file.size > MAX_BYTES) return toast.error("Image must be under 1 MB");
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex items-center gap-4">
      {shape === "circle" ? (
        <Avatar name={name || "?"} src={value} size={64} />
      ) : (
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-2">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="Logo" className="h-full w-full object-contain" />
          ) : (
            <ImagePlus className="h-5 w-5 text-muted" />
          )}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => ref.current?.click()}>
            <ImagePlus className="h-3.5 w-3.5" /> Upload
          </Button>
          {value && (
            <Button variant="ghost" size="sm" onClick={() => onChange("")}>
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
          )}
        </div>
        <p className="text-xs text-muted">PNG, JPG, WEBP or SVG · max 1 MB</p>
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
