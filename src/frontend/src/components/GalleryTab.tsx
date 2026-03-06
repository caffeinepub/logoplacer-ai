import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Download, Images, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

/* ─── Types ─────────────────────────────────────────────────────── */
interface GalleryItem {
  id: string;
  dataUrl: string;
  filename: string;
  ts: number;
}

function formatDate(ts: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

/* ─── GalleryTab ────────────────────────────────────────────────── */
export default function GalleryTab() {
  const [items, setItems] = useState<GalleryItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("logoGallery") ?? "[]");
    } catch {
      return [];
    }
  });

  const refresh = useCallback(() => {
    try {
      setItems(JSON.parse(localStorage.getItem("logoGallery") ?? "[]"));
    } catch {
      setItems([]);
    }
  }, []);

  const downloadItem = (item: GalleryItem) => {
    const a = document.createElement("a");
    a.href = item.dataUrl;
    a.download = item.filename;
    a.click();
  };

  const deleteItem = (id: string) => {
    const updated = items.filter((i) => i.id !== id);
    setItems(updated);
    localStorage.setItem("logoGallery", JSON.stringify(updated));
    toast.success("Image removed from gallery");
  };

  const clearAll = () => {
    setItems([]);
    localStorage.removeItem("logoGallery");
    toast.success("Gallery cleared");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
            <Images className="w-5 h-5 text-primary" />
            Gallery
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            All processed images saved to your session storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <Badge className="font-mono-brand text-[9px] bg-primary/20 text-primary border-primary/30 uppercase tracking-widest">
              {items.length} image{items.length > 1 ? "s" : ""}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={refresh}
            className="h-8 px-3 text-xs font-mono-brand text-muted-foreground hover:text-primary gap-1.5"
          >
            <RefreshCw className="w-3 h-3" />
            Refresh
          </Button>
          {items.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  data-ocid="gallery.clear_button"
                  className="h-8 px-3 text-xs font-display font-semibold border-destructive/40 text-destructive hover:bg-destructive/10 gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-card border-border/60">
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-display text-foreground">
                    Clear Gallery
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-muted-foreground text-sm">
                    This will permanently remove all {items.length} image
                    {items.length > 1 ? "s" : ""} from the gallery. This action
                    cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel
                    data-ocid="gallery.cancel_button"
                    className="font-display font-semibold text-sm border-border/60"
                  >
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={clearAll}
                    data-ocid="gallery.confirm_button"
                    className="font-display font-semibold text-sm bg-destructive text-destructive-foreground hover:bg-destructive/80"
                  >
                    Clear All
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Empty state */}
      {items.length === 0 && (
        <div
          data-ocid="gallery.empty_state"
          className="flex flex-col items-center justify-center py-20 text-muted-foreground border border-border/40 rounded-xl bg-card/40"
        >
          <div className="w-16 h-16 rounded-2xl border border-border/60 bg-background flex items-center justify-center mb-4">
            <Images className="w-7 h-7 opacity-30" />
          </div>
          <p className="font-display font-semibold text-sm text-foreground/60">
            Gallery is empty
          </p>
          <p className="text-xs mt-1.5 max-w-xs text-center leading-relaxed">
            Process images in the{" "}
            <strong className="text-foreground/60">Process</strong> tab and save
            them here
          </p>
        </div>
      )}

      {/* Grid */}
      {items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item, idx) => (
            <GalleryCard
              key={item.id}
              item={item}
              index={idx}
              onDownload={downloadItem}
              onDelete={deleteItem}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── GalleryCard ───────────────────────────────────────────────── */
function GalleryCard({
  item,
  index,
  onDownload,
  onDelete,
}: {
  item: GalleryItem;
  index: number;
  onDownload: (item: GalleryItem) => void;
  onDelete: (id: string) => void;
}) {
  // Only add ocid to first 3 for deterministic markers
  const ocid = index < 3 ? `gallery.item.${index + 1}` : undefined;
  const deleteOcid =
    index < 3 ? `gallery.delete_button.${index + 1}` : undefined;

  return (
    <Card
      data-ocid={ocid}
      className="bg-card border-border/60 overflow-hidden group hover:border-primary/30 transition-colors duration-200"
    >
      <CardHeader className="p-0">
        <div
          className="relative overflow-hidden"
          style={{ aspectRatio: "16/9" }}
        >
          <img
            src={item.dataUrl}
            alt={item.filename}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
          {/* Hover overlay */}
          <div className="absolute inset-0 bg-background/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDownload(item)}
              className="w-9 h-9 bg-primary/90 text-primary-foreground hover:bg-primary rounded-lg"
            >
              <Download className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              data-ocid={deleteOcid}
              onClick={() => onDelete(item.id)}
              className="w-9 h-9 bg-destructive/90 text-destructive-foreground hover:bg-destructive rounded-lg"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-3 py-2">
        <CardTitle className="font-display text-xs font-semibold truncate text-foreground leading-snug">
          {item.filename}
        </CardTitle>
        <p className="font-mono-brand text-[9px] text-muted-foreground mt-0.5">
          {formatDate(item.ts)}
        </p>
      </CardContent>
      <CardFooter className="px-3 pb-3 pt-0 gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDownload(item)}
          className="flex-1 h-7 text-[10px] font-mono-brand border-border/60 gap-1 hover:border-primary/40 hover:text-primary"
        >
          <Download className="w-3 h-3" />
          Download
        </Button>
        <Button
          variant="ghost"
          size="icon"
          data-ocid={deleteOcid}
          onClick={() => onDelete(item.id)}
          className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 flex-shrink-0"
        >
          <Trash2 className="w-3 h-3" />
        </Button>
      </CardFooter>
    </Card>
  );
}
