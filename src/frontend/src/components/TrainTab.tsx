import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Brain,
  CheckCircle2,
  Crosshair,
  Info,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/* ─── Types ─────────────────────────────────────────────────────── */
export interface PlacementRegion {
  x: number; // 0-1
  y: number;
  w: number;
  h: number;
}

interface TrainImage {
  id: string;
  dataUrl: string;
  filename: string;
  region: PlacementRegion | null;
}

/* ─── Text detection helper ─────────────────────────────────────── */
function detectTextZones(
  canvas: HTMLCanvasElement,
  origW: number,
  origH: number,
): { x: number; y: number; w: number; h: number }[] {
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const { width, height } = canvas;

  // Get pixel data
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, width, height).data;
  } catch {
    return [];
  }

  const blockSize = 32;
  const cols = Math.ceil(width / blockSize);
  const rows = Math.ceil(height / blockSize);
  const zones: { x: number; y: number; w: number; h: number }[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const bx = col * blockSize;
      const by = row * blockSize;
      const bw = Math.min(blockSize, width - bx);
      const bh = Math.min(blockSize, height - by);

      let darkCount = 0;
      const total = bw * bh;

      for (let py = by; py < by + bh; py++) {
        for (let px = bx; px < bx + bw; px++) {
          const idx = (py * width + px) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum < 100) darkCount++;
        }
      }

      const density = darkCount / total;
      if (density > 0.08 && density < 0.7) {
        // Text-like density
        const scaleX = origW / width;
        const scaleY = origH / height;
        zones.push({
          x: bx * scaleX,
          y: by * scaleY,
          w: bw * scaleX,
          h: bh * scaleY,
        });
      }
    }
  }

  // Merge adjacent zones
  return zones;
}

/* ─── Training Canvas ───────────────────────────────────────────── */
function TrainCanvas({
  image,
  onRegionSet,
}: {
  image: TrainImage;
  onRegionSet: (id: string, region: PlacementRegion) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const drawingRef = useRef(false);
  const startRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const textZonesRef = useRef<{ x: number; y: number; w: number; h: number }[]>(
    [],
  );
  const [region, setRegion] = useState<PlacementRegion | null>(image.region);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Draw text hint zones (faint blue)
    ctx.strokeStyle = "rgba(100, 200, 255, 0.4)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const z of textZonesRef.current) {
      const sx = z.x * (canvas.width / img.naturalWidth);
      const sy = z.y * (canvas.height / img.naturalHeight);
      const sw = z.w * (canvas.width / img.naturalWidth);
      const sh = z.h * (canvas.height / img.naturalHeight);
      ctx.strokeRect(sx, sy, sw, sh);
    }
    ctx.setLineDash([]);

    // Draw saved region
    if (region) {
      const rx = region.x * canvas.width;
      const ry = region.y * canvas.height;
      const rw = region.w * canvas.width;
      const rh = region.h * canvas.height;

      ctx.fillStyle = "rgba(20, 200, 220, 0.18)";
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = "rgba(20, 210, 230, 0.9)";
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, ry, rw, rh);

      // Corner handles
      const hs = 6;
      ctx.fillStyle = "rgba(20, 210, 230, 1)";
      for (const [hx, hy] of [
        [rx, ry],
        [rx + rw - hs, ry],
        [rx, ry + rh - hs],
        [rx + rw - hs, ry + rh - hs],
      ]) {
        ctx.fillRect(hx, hy, hs, hs);
      }

      // Label
      ctx.fillStyle = "rgba(20, 210, 230, 0.9)";
      ctx.font = "bold 11px monospace";
      const label = `LOGO ZONE  ${(region.x * 100).toFixed(1)}% ${(region.y * 100).toFixed(1)}%  ${(region.w * 100).toFixed(1)}×${(region.h * 100).toFixed(1)}%`;
      const pad = 4;
      const lw = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(8, 20, 35, 0.8)";
      ctx.fillRect(rx, ry - 20, lw + pad * 2, 18);
      ctx.fillStyle = "rgba(20, 210, 230, 1)";
      ctx.fillText(label, rx + pad, ry - 6);
    }

    // Draw active drag rect
    if (drawingRef.current) {
      const x = Math.min(startRef.current.x, currentRef.current.x);
      const y = Math.min(startRef.current.y, currentRef.current.y);
      const w = Math.abs(currentRef.current.x - startRef.current.x);
      const h = Math.abs(currentRef.current.y - startRef.current.y);

      ctx.fillStyle = "rgba(20, 200, 220, 0.12)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(20, 210, 230, 0.8)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
    }
  }, [region]);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Detect text zones after image loads
      const offscreen = document.createElement("canvas");
      offscreen.width = Math.min(img.naturalWidth, 400);
      offscreen.height = Math.round(
        offscreen.width * (img.naturalHeight / img.naturalWidth),
      );
      const octx = offscreen.getContext("2d");
      if (octx) {
        octx.drawImage(img, 0, 0, offscreen.width, offscreen.height);
        textZonesRef.current = detectTextZones(
          offscreen,
          img.naturalWidth,
          img.naturalHeight,
        );
      }

      draw();
    };
    img.src = image.dataUrl;
  }, [image.dataUrl, draw]);

  useEffect(() => {
    draw();
  }, [draw]);

  const getCanvasPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getCanvasPos(e);
    drawingRef.current = true;
    startRef.current = pos;
    currentRef.current = pos;
  };

  const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    currentRef.current = getCanvasPos(e);
    draw();
  };

  const onMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const end = getCanvasPos(e);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const x = Math.min(startRef.current.x, end.x) / canvas.width;
    const y = Math.min(startRef.current.y, end.y) / canvas.height;
    const w = Math.abs(end.x - startRef.current.x) / canvas.width;
    const h = Math.abs(end.y - startRef.current.y) / canvas.height;

    if (w > 0.02 && h > 0.02) {
      const newRegion = { x, y, w, h };
      setRegion(newRegion);
      onRegionSet(image.id, newRegion);
    }
    draw();
  };

  return (
    <div className="relative group">
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        data-ocid="train.canvas_target"
        className="w-full rounded-lg border border-border/60 cursor-crosshair select-none"
        style={{ aspectRatio: "16/9", objectFit: "contain" }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      />
      {!region && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-background/70 backdrop-blur-sm rounded-lg px-3 py-2 border border-border/60 flex items-center gap-2">
            <Crosshair className="w-3.5 h-3.5 text-primary animate-pulse" />
            <span className="font-mono-brand text-[10px] text-muted-foreground uppercase tracking-widest">
              Click & drag to mark logo zone
            </span>
          </div>
        </div>
      )}
      {region && (
        <div className="absolute bottom-2 right-2 bg-primary/10 border border-primary/30 rounded px-2 py-1">
          <span className="font-mono-brand text-[9px] text-primary uppercase tracking-widest">
            {(region.x * 100).toFixed(1)}% {(region.y * 100).toFixed(1)}% &nbsp;
            {(region.w * 100).toFixed(1)}w × {(region.h * 100).toFixed(1)}h
          </span>
        </div>
      )}
    </div>
  );
}

/* ─── TrainTab ───────────────────────────────────────────────────── */
export default function TrainTab() {
  const [images, setImages] = useState<TrainImage[]>([]);
  const [computed, setComputed] = useState(false);
  const dragRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const loadFile = (file: File): Promise<TrainImage> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        resolve({
          id: `${Date.now()}-${Math.random()}`,
          dataUrl: e.target?.result as string,
          filename: file.name,
          region: null,
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!arr.length) return;
    const loaded = await Promise.all(arr.map(loadFile));
    setImages((prev) => [...prev, ...loaded]);
    setComputed(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handleFiles(e.target.files);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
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

  const setRegion = (id: string, region: PlacementRegion) => {
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, region } : img)),
    );
    setComputed(false);
  };

  const deleteImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
    setComputed(false);
  };

  const computePreference = () => {
    const marked = images.filter((img) => img.region !== null);
    if (marked.length === 0) {
      toast.error("Mark at least one image first");
      return;
    }

    const avg = marked.reduce(
      (acc, img) => ({
        x: acc.x + img.region!.x,
        y: acc.y + img.region!.y,
        w: acc.w + img.region!.w,
        h: acc.h + img.region!.h,
      }),
      { x: 0, y: 0, w: 0, h: 0 },
    );

    const n = marked.length;
    const pref: PlacementRegion = {
      x: avg.x / n,
      y: avg.y / n,
      w: avg.w / n,
      h: avg.h / n,
    };

    localStorage.setItem("logoPlacementPref", JSON.stringify(pref));
    localStorage.setItem(
      "logoTrainingRegions",
      JSON.stringify(
        marked.map((img) => ({ filename: img.filename, region: img.region })),
      ),
    );

    setComputed(true);
    toast.success(`Preference computed from ${n} image${n > 1 ? "s" : ""}`, {
      description: `Zone: ${(pref.x * 100).toFixed(1)}%, ${(pref.y * 100).toFixed(1)}%  |  ${(pref.w * 100).toFixed(1)}w × ${(pref.h * 100).toFixed(1)}h`,
    });
  };

  const markedCount = images.filter((i) => i.region !== null).length;

  return (
    <div className="space-y-6">
      {/* Section header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" />
            Train Placement Model
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            Upload demo images and draw rectangles to mark where the logo should
            appear. The app learns your preferred placement from all marked
            regions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {markedCount > 0 && (
            <Badge
              variant="outline"
              className="font-mono-brand text-[10px] border-primary/40 text-primary uppercase tracking-widest"
            >
              {markedCount}/{images.length} marked
            </Badge>
          )}
          <Button
            onClick={computePreference}
            data-ocid="train.compute_button"
            disabled={markedCount === 0}
            size="sm"
            className="font-display font-semibold text-xs bg-primary text-primary-foreground hover:bg-primary/80 gap-1.5 disabled:opacity-40"
          >
            <Brain className="w-3.5 h-3.5" />
            Compute Preference
          </Button>
        </div>
      </div>

      {/* Success banner */}
      {computed && (
        <div className="flex items-center gap-2.5 bg-primary/10 border border-primary/30 rounded-lg px-4 py-3">
          <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
          <p className="text-sm font-display font-semibold text-primary">
            Placement preference saved! Switch to the <strong>Process</strong>{" "}
            tab to apply it.
          </p>
        </div>
      )}

      {/* Hint */}
      <div className="flex items-start gap-2 bg-accent/30 border border-border/40 rounded-lg px-3 py-2.5">
        <Info className="w-3.5 h-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Faint <span className="text-cyan-400">blue dashed outlines</span> show
          detected text zones in each image — use them as guides for placing
          your logo near or away from text areas.
        </p>
      </div>

      {/* Drop zone */}
      <div
        data-ocid="train.dropzone"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`relative border-2 border-dashed rounded-xl transition-all duration-200 ${
          isDragging
            ? "border-primary/70 bg-primary/8 drop-active"
            : "border-border/50 hover:border-border/80 bg-card/50"
        }`}
      >
        <label
          htmlFor="train-file-input"
          className="flex flex-col items-center justify-center gap-3 py-10 cursor-pointer"
        >
          <div
            className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition-all ${
              isDragging
                ? "border-primary bg-primary/15"
                : "border-border/60 bg-background"
            }`}
          >
            <Upload
              className={`w-6 h-6 transition-colors ${isDragging ? "text-primary" : "text-muted-foreground"}`}
            />
          </div>
          <div className="text-center">
            <p className="font-display font-semibold text-sm text-foreground">
              Drop demo images here
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              or{" "}
              <span className="text-primary underline underline-offset-2">
                browse files
              </span>{" "}
              · JPG, PNG
            </p>
          </div>
          <input
            id="train-file-input"
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            data-ocid="train.upload_button"
            onChange={handleInputChange}
          />
        </label>
      </div>

      {/* Empty state */}
      {images.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <p className="font-mono-brand text-xs uppercase tracking-widest">
            No training images yet
          </p>
        </div>
      )}

      {/* Image grid */}
      <div className="space-y-6">
        {images.map((img, idx) => (
          <Card
            key={img.id}
            className="bg-card border-border/60 overflow-hidden"
          >
            <CardHeader className="pb-3 pt-4 px-4 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-brand text-[10px] text-muted-foreground w-6 text-right flex-shrink-0">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <CardTitle className="font-display text-sm font-semibold truncate text-foreground">
                  {img.filename}
                </CardTitle>
                {img.region ? (
                  <Badge className="font-mono-brand text-[9px] bg-primary/20 text-primary border-primary/30 uppercase tracking-widest flex-shrink-0">
                    Marked
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="font-mono-brand text-[9px] text-muted-foreground uppercase tracking-widest flex-shrink-0"
                  >
                    Pending
                  </Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteImage(img.id)}
                className="w-7 h-7 flex-shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <TrainCanvas image={img} onRegionSet={setRegion} />
              {img.region && (
                <div className="mt-2 flex gap-4 font-mono-brand text-[10px] text-muted-foreground">
                  <span>
                    X:{" "}
                    <span className="text-primary">
                      {(img.region.x * 100).toFixed(1)}%
                    </span>
                  </span>
                  <span>
                    Y:{" "}
                    <span className="text-primary">
                      {(img.region.y * 100).toFixed(1)}%
                    </span>
                  </span>
                  <span>
                    W:{" "}
                    <span className="text-primary">
                      {(img.region.w * 100).toFixed(1)}%
                    </span>
                  </span>
                  <span>
                    H:{" "}
                    <span className="text-primary">
                      {(img.region.h * 100).toFixed(1)}%
                    </span>
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Regions summary */}
      {markedCount > 0 && (
        <Card className="bg-card border-border/60">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="font-display text-sm font-semibold text-foreground">
              Marked Regions Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="space-y-1.5">
              {images
                .filter((i) => i.region)
                .map((img, idx) => (
                  <div
                    key={img.id}
                    className="flex items-center gap-3 font-mono-brand text-[10px] text-muted-foreground border border-border/40 rounded px-3 py-1.5 bg-background/50"
                  >
                    <span className="text-primary w-4">{idx + 1}.</span>
                    <span className="truncate flex-1">{img.filename}</span>
                    <span className="flex gap-3 text-[9px] opacity-80">
                      <span>x={(img.region!.x * 100).toFixed(1)}%</span>
                      <span>y={(img.region!.y * 100).toFixed(1)}%</span>
                      <span>w={(img.region!.w * 100).toFixed(1)}%</span>
                      <span>h={(img.region!.h * 100).toFixed(1)}%</span>
                    </span>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
