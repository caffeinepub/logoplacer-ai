import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Layers,
  Loader2,
  Move,
  RotateCcw,
  Save,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { PlacementRegion } from "./TrainTab";

/* ─── Types ─────────────────────────────────────────────────────── */
interface ProcessedImage {
  id: string;
  filename: string;
  originalDataUrl: string;
  processedDataUrl: string;
  // Fine-tune override (as fractions of image)
  override: PlacementRegion | null;
}

/* ─── Composite engine ──────────────────────────────────────────── */
async function compositeImage(
  imageUrl: string,
  logoUrl: string,
  placement: PlacementRegion,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const logo = new Image();
      logo.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not available"));

        // Draw base image
        ctx.drawImage(img, 0, 0);

        // Calculate logo placement
        const lx = placement.x * img.naturalWidth;
        const ly = placement.y * img.naturalHeight;
        const lw = placement.w * img.naturalWidth;
        const lh = placement.h * img.naturalHeight;

        // Maintain logo aspect ratio within the bounding box
        const logoAspect = logo.naturalWidth / logo.naturalHeight;
        const boxAspect = lw / lh;
        let drawW = lw;
        let drawH = lh;
        let offsetX = 0;
        let offsetY = 0;
        if (logoAspect > boxAspect) {
          drawH = lw / logoAspect;
          offsetY = (lh - drawH) / 2;
        } else {
          drawW = lh * logoAspect;
          offsetX = (lw - drawW) / 2;
        }

        ctx.drawImage(logo, lx + offsetX, ly + offsetY, drawW, drawH);

        resolve(canvas.toDataURL("image/png"));
      };
      logo.onerror = reject;
      logo.src = logoUrl;
    };
    img.onerror = reject;
    img.src = imageUrl;
  });
}

/* ─── Fine-tune canvas ──────────────────────────────────────────── */
function FineTuneCanvas({
  item,
  placement,
  onOverride,
}: {
  item: ProcessedImage;
  placement: PlacementRegion;
  onOverride: (id: string, region: PlacementRegion) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const logoRef = useRef<HTMLImageElement | null>(null);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const [region, setRegion] = useState<PlacementRegion>(
    item.override ?? placement,
  );

  const draw = useCallback((r: PlacementRegion) => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    const logo = logoRef.current;
    if (!canvas || !img || !logo) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const lx = r.x * canvas.width;
    const ly = r.y * canvas.height;
    const lw = r.w * canvas.width;
    const lh = r.h * canvas.height;

    const logoAspect = logo.naturalWidth / logo.naturalHeight;
    const boxAspect = lw / lh;
    let drawW = lw;
    let drawH = lh;
    let offsetX = 0;
    let offsetY = 0;
    if (logoAspect > boxAspect) {
      drawH = lw / logoAspect;
      offsetY = (lh - drawH) / 2;
    } else {
      drawW = lh * logoAspect;
      offsetX = (lw - drawW) / 2;
    }

    ctx.drawImage(logo, lx + offsetX, ly + offsetY, drawW, drawH);

    // Draw drag handle border
    ctx.strokeStyle = "rgba(20, 210, 230, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(lx, ly, lw, lh);
    ctx.setLineDash([]);

    // Move icon hint
    ctx.fillStyle = "rgba(20, 210, 230, 0.85)";
    ctx.font = "10px monospace";
    ctx.fillText("⠿ drag", lx + 4, ly + 13);
  }, []);

  useEffect(() => {
    const loadImages = async () => {
      const [img, logo] = await Promise.all([
        new Promise<HTMLImageElement>((res) => {
          const i = new Image();
          i.onload = () => res(i);
          i.src = item.originalDataUrl;
        }),
        new Promise<HTMLImageElement>((res) => {
          const i = new Image();
          i.onload = () => res(i);
          i.src = localStorage.getItem("logoImage") ?? "";
        }),
      ]);
      imgRef.current = img;
      logoRef.current = logo;
      draw(region);
    };
    loadImages();
  }, [item.originalDataUrl, draw, region]);

  const getCanvasPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getCanvasPos(e);
    // Check if clicking within the logo box
    if (
      pos.x >= region.x &&
      pos.x <= region.x + region.w &&
      pos.y >= region.y &&
      pos.y <= region.y + region.h
    ) {
      dragState.current = {
        active: true,
        startX: pos.x,
        startY: pos.y,
        origX: region.x,
        origY: region.y,
      };
    }
  };

  const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragState.current.active) return;
    const pos = getCanvasPos(e);
    const dx = pos.x - dragState.current.startX;
    const dy = pos.y - dragState.current.startY;
    const newX = Math.max(
      0,
      Math.min(1 - region.w, dragState.current.origX + dx),
    );
    const newY = Math.max(
      0,
      Math.min(1 - region.h, dragState.current.origY + dy),
    );
    const updated = { ...region, x: newX, y: newY };
    setRegion(updated);
    draw(updated);
  };

  const onMouseUp = () => {
    if (dragState.current.active) {
      dragState.current.active = false;
      onOverride(item.id, region);
    }
  };

  const reset = () => {
    setRegion(placement);
    draw(placement);
    onOverride(item.id, placement);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono-brand text-[10px] text-muted-foreground uppercase tracking-widest flex items-center gap-1">
          <Move className="w-3 h-3" />
          Fine-tune — drag logo to reposition
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={reset}
          className="h-6 px-2 text-[10px] font-mono-brand text-muted-foreground hover:text-primary gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </Button>
      </div>
      <canvas
        ref={canvasRef}
        width={800}
        height={450}
        className="w-full rounded-lg border border-primary/30 cursor-move select-none"
        style={{ aspectRatio: "16/9" }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      />
    </div>
  );
}

/* ─── ProcessedCard ─────────────────────────────────────────────── */
function ProcessedCard({
  item,
  index,
  placement,
  onOverride,
  onDownload,
}: {
  item: ProcessedImage;
  index: number;
  placement: PlacementRegion;
  onOverride: (id: string, region: PlacementRegion) => void;
  onDownload: (item: ProcessedImage) => void;
}) {
  const [showFineTune, setShowFineTune] = useState(false);

  return (
    <Card className="bg-card border-border/60 overflow-hidden">
      <CardHeader className="pb-2 pt-3 px-3 flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono-brand text-[10px] text-muted-foreground flex-shrink-0">
            {String(index + 1).padStart(2, "0")}
          </span>
          <CardTitle className="font-display text-xs font-semibold truncate text-foreground">
            {item.filename}
          </CardTitle>
          {item.override && (
            <Badge className="font-mono-brand text-[9px] bg-amber-500/20 text-amber-400 border-amber-500/30 uppercase tracking-widest flex-shrink-0">
              Custom
            </Badge>
          )}
        </div>
        <div className="flex gap-1 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowFineTune(!showFineTune)}
            className="h-6 px-2 text-[10px] font-mono-brand text-muted-foreground hover:text-primary gap-1"
          >
            <Move className="w-3 h-3" />
            {showFineTune ? "Hide" : "Tune"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDownload(item)}
            className="h-6 px-2 text-[10px] font-mono-brand text-muted-foreground hover:text-primary gap-1"
          >
            <Download className="w-3 h-3" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 space-y-3">
        {!showFineTune && (
          <img
            src={item.processedDataUrl}
            alt={item.filename}
            className="w-full rounded-md border border-border/40 object-cover"
            style={{ aspectRatio: "16/9" }}
          />
        )}
        {showFineTune && (
          <FineTuneCanvas
            item={item}
            placement={item.override ?? placement}
            onOverride={onOverride}
          />
        )}
      </CardContent>
    </Card>
  );
}

/* ─── ProcessTab ────────────────────────────────────────────────── */
export default function ProcessTab() {
  const [processedImages, setProcessedImages] = useState<ProcessedImage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef(false);

  const logoDataUrl = localStorage.getItem("logoImage");
  const prefRaw = localStorage.getItem("logoPlacementPref");
  const placement: PlacementRegion | null = prefRaw
    ? JSON.parse(prefRaw)
    : null;

  const processFiles = useCallback(
    async (files: File[]) => {
      if (!logoDataUrl) {
        toast.error("No logo uploaded", {
          description: "Go to the Logo tab first",
        });
        return;
      }
      if (!placement) {
        toast.error("No placement preference", {
          description: "Train the model first",
        });
        return;
      }

      const imageFiles = files.filter((f) => f.type.startsWith("image/"));
      if (!imageFiles.length) return;

      setIsProcessing(true);
      setProgress(0);

      const results: ProcessedImage[] = [];
      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        try {
          const originalDataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.readAsDataURL(file);
          });

          const processedDataUrl = await compositeImage(
            originalDataUrl,
            logoDataUrl,
            placement,
          );

          results.push({
            id: `${Date.now()}-${i}`,
            filename: file.name,
            originalDataUrl,
            processedDataUrl,
            override: null,
          });
        } catch (err) {
          console.error("Failed to process", file.name, err);
        }
        setProgress(Math.round(((i + 1) / imageFiles.length) * 100));
      }

      setProcessedImages((prev) => [...prev, ...results]);
      setIsProcessing(false);
      toast.success(
        `Processed ${results.length} image${results.length > 1 ? "s" : ""}`,
        {
          description: "Review and save to gallery",
        },
      );
    },
    [logoDataUrl, placement],
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    dragRef.current = false;
    if (e.dataTransfer.files) processFiles(Array.from(e.dataTransfer.files));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!dragRef.current) {
      dragRef.current = true;
      setIsDragging(true);
    }
  };

  const handleDragLeave = () => {
    dragRef.current = false;
    setIsDragging(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) processFiles(Array.from(e.target.files));
  };

  const handleOverride = useCallback(
    async (id: string, region: PlacementRegion) => {
      if (!logoDataUrl) return;
      const item = processedImages.find((p) => p.id === id);
      if (!item) return;

      try {
        const newDataUrl = await compositeImage(
          item.originalDataUrl,
          logoDataUrl,
          region,
        );
        setProcessedImages((prev) =>
          prev.map((p) =>
            p.id === id
              ? { ...p, processedDataUrl: newDataUrl, override: region }
              : p,
          ),
        );
      } catch (err) {
        console.error("Fine-tune composite failed", err);
      }
    },
    [processedImages, logoDataUrl],
  );

  const downloadItem = (item: ProcessedImage) => {
    const a = document.createElement("a");
    a.href = item.processedDataUrl;
    a.download = `logoplaced_${item.filename.replace(/\.[^.]+$/, "")}.png`;
    a.click();
  };

  const downloadAll = () => {
    processedImages.forEach((item, i) => {
      setTimeout(() => downloadItem(item), i * 150);
    });
    toast.success(`Downloading ${processedImages.length} images`);
  };

  const saveToGallery = () => {
    if (!processedImages.length) {
      toast.error("No processed images to save");
      return;
    }
    const existing: object[] = JSON.parse(
      localStorage.getItem("logoGallery") ?? "[]",
    );
    const newItems = processedImages.map((item) => ({
      id: item.id,
      dataUrl: item.processedDataUrl,
      filename: `logoplaced_${item.filename.replace(/\.[^.]+$/, "")}.png`,
      ts: Date.now(),
    }));
    localStorage.setItem(
      "logoGallery",
      JSON.stringify([...existing, ...newItems]),
    );
    toast.success(
      `Saved ${newItems.length} image${newItems.length > 1 ? "s" : ""} to gallery`,
    );
  };

  const hasPrerequisites = !!logoDataUrl && !!placement;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" />
            Batch Process Images
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            Upload images and the logo will be automatically placed using your
            trained preference.
          </p>
        </div>
        {processedImages.length > 0 && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={downloadAll}
              data-ocid="process.primary_button"
              className="font-display font-semibold text-xs border-border/60 gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download All
            </Button>
            <Button
              size="sm"
              onClick={saveToGallery}
              data-ocid="process.save_button"
              className="font-display font-semibold text-xs bg-primary text-primary-foreground hover:bg-primary/80 gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              Save All to Gallery
            </Button>
          </div>
        )}
      </div>

      {/* Prerequisites warning */}
      {!hasPrerequisites && (
        <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3">
          <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-sm font-display font-semibold text-amber-300">
              Setup required
            </p>
            <ul className="text-xs text-amber-300/70 space-y-0.5">
              {!logoDataUrl && (
                <li>
                  • Upload your logo in the <strong>Logo</strong> tab
                </li>
              )}
              {!placement && (
                <li>
                  • Train placement preference in the <strong>Train</strong> tab
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Placement info */}
      {placement && (
        <div className="flex items-center gap-3 bg-primary/8 border border-primary/20 rounded-lg px-4 py-2.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
          <span className="font-mono-brand text-[10px] text-primary uppercase tracking-widest">
            Using placement: x={(placement.x * 100).toFixed(1)}% y=
            {(placement.y * 100).toFixed(1)}% w={(placement.w * 100).toFixed(1)}
            % h={(placement.h * 100).toFixed(1)}%
          </span>
        </div>
      )}

      {/* Drop zone */}
      <div
        data-ocid="process.dropzone"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`relative border-2 border-dashed rounded-xl transition-all duration-200 ${
          isDragging
            ? "border-primary/70 bg-primary/8 drop-active"
            : "border-border/50 hover:border-border/80 bg-card/50"
        } ${!hasPrerequisites ? "opacity-50 pointer-events-none" : ""}`}
      >
        <label
          htmlFor="process-file-input"
          className="flex flex-col items-center justify-center gap-3 py-10 cursor-pointer"
        >
          <div
            className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition-all ${
              isDragging
                ? "border-primary bg-primary/15 glow-cyan"
                : "border-border/60 bg-background"
            }`}
          >
            {isProcessing ? (
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            ) : (
              <Upload
                className={`w-6 h-6 transition-colors ${isDragging ? "text-primary" : "text-muted-foreground"}`}
              />
            )}
          </div>
          <div className="text-center">
            <p className="font-display font-semibold text-sm text-foreground">
              {isProcessing ? "Processing..." : "Drop images to process"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {!isProcessing && (
                <>
                  or{" "}
                  <span className="text-primary underline underline-offset-2">
                    browse files
                  </span>{" "}
                  · batch processing supported
                </>
              )}
            </p>
          </div>
          <input
            id="process-file-input"
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            data-ocid="process.upload_button"
            onChange={handleInputChange}
            disabled={isProcessing || !hasPrerequisites}
          />
        </label>
      </div>

      {/* Progress */}
      {isProcessing && (
        <div data-ocid="process.loading_state" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-brand text-[10px] text-muted-foreground uppercase tracking-widest">
              Processing images...
            </span>
            <span className="font-mono-brand text-[10px] text-primary">
              {progress}%
            </span>
          </div>
          <Progress value={progress} className="h-1.5 bg-muted" />
        </div>
      )}

      {/* Results grid */}
      {processedImages.length > 0 && !isProcessing && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <span className="font-display text-sm font-semibold text-foreground">
              Processed Images
            </span>
            <Badge className="font-mono-brand text-[9px] bg-primary/20 text-primary border-primary/30">
              {processedImages.length}
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {processedImages.map((item, idx) => (
              <ProcessedCard
                key={item.id}
                item={item}
                index={idx}
                placement={placement ?? { x: 0, y: 0, w: 0.2, h: 0.1 }}
                onOverride={handleOverride}
                onDownload={downloadItem}
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {processedImages.length === 0 && !isProcessing && hasPrerequisites && (
        <div className="text-center py-12 text-muted-foreground">
          <Layers className="w-8 h-8 mx-auto mb-3 opacity-30" />
          <p className="font-mono-brand text-xs uppercase tracking-widest">
            No processed images yet
          </p>
          <p className="text-xs mt-1">Upload images above to get started</p>
        </div>
      )}
    </div>
  );
}
