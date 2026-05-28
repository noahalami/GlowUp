"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { Upload, Trash2, Star, X, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { ProviderSidebar, ProviderBottomNav } from "@/components/provider/ProviderNav";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { PortfolioItem, Provider } from "@/types";

const MAX_PHOTOS = 50;
const CATEGORIES = ["tattoo", "hair", "nails", "massage", "barber", "skincare", "other"];

// Client-side image compression
async function compressImage(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const img = document.createElement("img");
    const url = URL.createObjectURL(file);

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const MAX_WIDTH = 1200;
      let { width, height } = img;

      if (width > MAX_WIDTH) {
        height = Math.round((height * MAX_WIDTH) / width);
        width = MAX_WIDTH;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);

      canvas.toBlob(
        (blob) => resolve(blob ?? file),
        "image/jpeg",
        0.8
      );
    };

    img.src = url;
  });
}

interface SortableItemProps {
  item: PortfolioItem;
  onDelete: (id: string) => void;
  onSetCover: (id: string) => void;
  isCover: boolean;
}

function SortableItem({ item, onDelete, onSetCover, isCover }: SortableItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative aspect-square rounded-xl overflow-hidden bg-bg3 group"
    >
      {/* Drag handle area */}
      <div
        {...attributes}
        {...listeners}
        className="absolute inset-0 cursor-grab active:cursor-grabbing z-10"
      />

      <Image
        src={item.image_url}
        alt={item.caption ?? "Portfolio"}
        fill
        className="object-cover"
        sizes="(max-width: 640px) 33vw, 200px"
      />

      {/* Overlay on hover */}
      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity z-20 flex items-center justify-center gap-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSetCover(item.id);
          }}
          title="Set as cover"
          className="w-8 h-8 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center hover:bg-accent/40 transition-colors"
        >
          <Star size={13} className={isCover ? "text-accent fill-accent" : "text-accent"} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(item.id);
          }}
          className="w-8 h-8 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center hover:bg-red-500/40 transition-colors"
        >
          <Trash2 size={13} className="text-red-400" />
        </button>
      </div>

      {isCover && (
        <div className="absolute top-1.5 left-1.5 z-20">
          <span className="px-1.5 py-0.5 bg-accent text-bg text-[10px] font-medium rounded-md">
            Cover
          </span>
        </div>
      )}

      {item.service_category && (
        <div className="absolute bottom-1.5 left-1.5 z-20">
          <span className="px-1.5 py-0.5 bg-black/50 text-white text-[10px] rounded-md capitalize">
            {item.service_category}
          </span>
        </div>
      )}
    </div>
  );
}

export default function PortfolioPage() {
  const { user } = useUser();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [provider, setProvider] = useState<Provider | null>(null);
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Pending upload state
  const [pendingFiles, setPendingFiles] = useState<{ file: File; preview: string }[]>([]);
  const [pendingCaption, setPendingCaption] = useState("");
  const [pendingCategory, setPendingCategory] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const loadItems = useCallback(async () => {
    if (!user) return;

    const { data: prov } = await supabase
      .from("providers")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (prov) {
      setProvider(prov as Provider);

      const { data } = await supabase
        .from("portfolio_items")
        .select("*")
        .eq("provider_id", prov.id)
        .order("sort_order");

      setItems((data as PortfolioItem[]) ?? []);
    }
  }, [user, supabase]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id || !provider) return;

    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);

    const reordered = arrayMove(items, oldIndex, newIndex);
    setItems(reordered);

    // Batch update sort_order
    const updates = reordered.map((item, idx) =>
      supabase
        .from("portfolio_items")
        .update({ sort_order: idx })
        .eq("id", item.id)
    );

    await Promise.all(updates);
  }

  function handleFileSelect(files: FileList | null) {
    if (!files) return;

    const newPending = Array.from(files)
      .filter((f) => f.type.startsWith("image/") && f.size <= 10 * 1024 * 1024)
      .map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      }));

    if (newPending.length !== files.length) {
      toast.error("Some files were skipped (max 10MB, images only)");
    }

    setPendingFiles(newPending);
  }

  async function uploadFiles() {
    if (!provider || pendingFiles.length === 0) return;

    if (items.length + pendingFiles.length > MAX_PHOTOS) {
      toast.error(`Cannot exceed ${MAX_PHOTOS} photos`);
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    const uploaded: PortfolioItem[] = [];

    for (let i = 0; i < pendingFiles.length; i++) {
      const { file, preview } = pendingFiles[i];

      // Compress
      const compressed = await compressImage(file);
      const fileName = `${provider.id}/${crypto.randomUUID()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("portfolio")
        .upload(fileName, compressed, { contentType: "image/jpeg" });

      if (uploadError) {
        toast.error(`Failed to upload ${file.name}`);
        continue;
      }

      const { data: urlData } = supabase.storage
        .from("portfolio")
        .getPublicUrl(fileName);

      const { data: inserted } = await supabase
        .from("portfolio_items")
        .insert({
          provider_id: provider.id,
          image_url: urlData.publicUrl,
          caption: pendingCaption || null,
          service_category: pendingCategory || null,
          sort_order: items.length + uploaded.length,
        })
        .select()
        .single();

      if (inserted) uploaded.push(inserted as PortfolioItem);

      setUploadProgress(Math.round(((i + 1) / pendingFiles.length) * 100));
      URL.revokeObjectURL(preview);
    }

    setItems((prev) => [...prev, ...uploaded]);
    setPendingFiles([]);
    setPendingCaption("");
    setPendingCategory("");
    setUploading(false);
    toast.success(`${uploaded.length} photo${uploaded.length > 1 ? "s" : ""} uploaded!`);
  }

  async function deleteItem(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item) return;

    const { error } = await supabase
      .from("portfolio_items")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error("Failed to delete");
      return;
    }

    setItems((prev) => prev.filter((i) => i.id !== id));
    toast.success("Photo deleted");
  }

  async function setCover(id: string) {
    if (!provider) return;

    // Reset all sort_orders, set this one to 0
    const reordered = [
      items.find((i) => i.id === id)!,
      ...items.filter((i) => i.id !== id),
    ].map((item, idx) => ({ ...item, sort_order: idx }));

    setItems(reordered);

    const updates = reordered.map((item) =>
      supabase.from("portfolio_items").update({ sort_order: item.sort_order }).eq("id", item.id)
    );
    await Promise.all(updates);
    toast.success("Cover photo updated");
  }

  const filteredItems =
    categoryFilter === "all"
      ? items
      : items.filter((i) => i.service_category === categoryFilter);

  return (
    <div className="flex min-h-screen bg-bg">
      <ProviderSidebar />

      <main className="flex-1 pb-20 md:pb-6">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur-md border-b border-[rgba(255,255,255,0.06)] px-4 md:px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-serif text-xl text-text">Portfolio</h1>
              <p className="text-xs text-muted">
                {items.length}/{MAX_PHOTOS} photos
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={items.length >= MAX_PHOTOS}
            >
              <Upload size={14} />
              Upload
            </Button>
          </div>
        </header>

        <div className="px-4 md:px-6 py-5 space-y-5">
          {/* Upload progress */}
          {uploading && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm text-muted">
                <span>Uploading...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-1.5 bg-bg3 rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Pending files preview */}
          {pendingFiles.length > 0 && (
            <div className="p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-text">
                  {pendingFiles.length} photo{pendingFiles.length > 1 ? "s" : ""} selected
                </p>
                <button onClick={() => setPendingFiles([])}>
                  <X size={16} className="text-muted hover:text-text" />
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {pendingFiles.map(({ preview }, i) => (
                  <div key={i} className="relative w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden">
                    <Image src={preview} alt="Preview" fill className="object-cover" />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Caption (optional)"
                  value={pendingCaption}
                  onChange={(e) => setPendingCaption(e.target.value)}
                  placeholder="e.g. Fine line rose"
                />
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-text/80">Category</label>
                  <select
                    value={pendingCategory}
                    onChange={(e) => setPendingCategory(e.target.value)}
                    className="w-full bg-bg3 text-text border border-[rgba(255,255,255,0.08)] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-accent"
                  >
                    <option value="">None</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c} className="capitalize">{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <Button fullWidth loading={uploading} onClick={uploadFiles}>
                Upload {pendingFiles.length} Photo{pendingFiles.length > 1 ? "s" : ""}
              </Button>
            </div>
          )}

          {/* Category filter tabs */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {["all", ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs capitalize border transition-all ${
                  categoryFilter === cat
                    ? "bg-accent/10 border-accent/40 text-accent"
                    : "bg-bg3 border-[rgba(255,255,255,0.08)] text-muted hover:text-text"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Photo grid with drag-drop */}
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-3 text-center">
              <ImageIcon size={40} className="text-muted/40" />
              <p className="text-muted text-sm">No photos yet</p>
              <Button
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                Upload your first photo
              </Button>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={filteredItems.map((i) => i.id)}
                strategy={rectSortingStrategy}
              >
                <div className="grid grid-cols-3 gap-2">
                  {filteredItems.map((item) => (
                    <SortableItem
                      key={item.id}
                      item={item}
                      onDelete={deleteItem}
                      onSetCover={setCover}
                      isCover={item.sort_order === 0}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      </main>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => handleFileSelect(e.target.files)}
      />

      <ProviderBottomNav />
    </div>
  );
}
