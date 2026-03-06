import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CheckCircle2,
  ImageIcon,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

export default function LogoTab() {
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(() =>
    localStorage.getItem("logoImage"),
  );
  const [isDragging, setIsDragging] = useState(false);
  const [logoInfo, setLogoInfo] = useState<{
    name: string;
    size: string;
  } | null>(null);
  const dragRef = useRef(false);

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (PNG, JPG, SVG)");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setLogoDataUrl(dataUrl);
      localStorage.setItem("logoImage", dataUrl);
      setLogoInfo({
        name: file.name,
        size: `${(file.size / 1024).toFixed(1)} KB`,
      });
      toast.success("Logo saved!", {
        description: `${file.name} — ready for placement`,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) processFile(e.target.files[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    dragRef.current = false;
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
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

  const clearLogo = () => {
    setLogoDataUrl(null);
    setLogoInfo(null);
    localStorage.removeItem("logoImage");
    toast.success("Logo removed");
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div>
        <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-primary" />
          Upload Your Logo
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Upload the logo that will be placed on all your processed images. PNG
          with transparency works best.
        </p>
      </div>

      {/* Drop zone */}
      {!logoDataUrl && (
        <div
          data-ocid="logo.dropzone"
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
            htmlFor="logo-file-input"
            className="flex flex-col items-center justify-center gap-4 py-16 cursor-pointer"
          >
            <div
              className={`w-20 h-20 rounded-2xl border-2 flex items-center justify-center transition-all ${
                isDragging
                  ? "border-primary bg-primary/15 glow-cyan"
                  : "border-border/60 bg-background"
              }`}
            >
              <ImageIcon
                className={`w-9 h-9 transition-colors ${isDragging ? "text-primary" : "text-muted-foreground"}`}
              />
            </div>
            <div className="text-center">
              <p className="font-display font-bold text-base text-foreground">
                Drop your logo here
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                or{" "}
                <span className="text-primary underline underline-offset-2 cursor-pointer">
                  choose file
                </span>
              </p>
              <p className="text-xs text-muted-foreground/60 mt-2 font-mono-brand uppercase tracking-widest">
                PNG · JPG · SVG · WebP
              </p>
            </div>
            <input
              id="logo-file-input"
              type="file"
              accept="image/*"
              className="sr-only"
              data-ocid="logo.upload_button"
              onChange={handleInputChange}
            />
          </label>
        </div>
      )}

      {/* Logo preview */}
      {logoDataUrl && (
        <Card className="bg-card border-border/60 overflow-hidden">
          <CardHeader className="pb-3 pt-4 px-4 flex flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              <CardTitle className="font-display text-sm font-semibold text-foreground">
                Logo Ready
              </CardTitle>
              <Badge className="font-mono-brand text-[9px] bg-primary/20 text-primary border-primary/30 uppercase tracking-widest">
                Saved
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="logo-replace-input"
                className="cursor-pointer"
                title="Replace logo"
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-7 h-7 text-muted-foreground hover:text-primary"
                  asChild
                >
                  <span>
                    <RefreshCw className="w-3.5 h-3.5" />
                  </span>
                </Button>
                <input
                  id="logo-replace-input"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleInputChange}
                />
              </label>
              <Button
                variant="ghost"
                size="icon"
                onClick={clearLogo}
                className="w-7 h-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-6">
            {/* Checkerboard background for transparency preview */}
            <div
              className="rounded-lg border border-border/60 overflow-hidden flex items-center justify-center"
              style={{
                background: `
                  repeating-conic-gradient(
                    oklch(0.22 0.010 240) 0% 25%,
                    oklch(0.18 0.008 240) 25% 50%
                  ) 0 0 / 20px 20px
                `,
                minHeight: "160px",
                padding: "24px",
              }}
            >
              <img
                src={logoDataUrl}
                alt="Logo preview"
                className="max-w-full max-h-48 object-contain drop-shadow-lg"
                style={{ filter: "drop-shadow(0 4px 16px rgba(0,0,0,0.6))" }}
              />
            </div>
            {logoInfo && (
              <div className="mt-3 flex items-center gap-4 font-mono-brand text-[10px] text-muted-foreground">
                <span className="text-foreground/80">{logoInfo.name}</span>
                <span>{logoInfo.size}</span>
              </div>
            )}
            <div className="mt-4 bg-primary/10 border border-primary/30 rounded-lg px-3 py-2.5">
              <p className="text-xs text-primary font-display font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Logo saved to session — ready to process images
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tips */}
      <Card className="bg-card/50 border-border/40">
        <CardContent className="px-4 py-4">
          <p className="font-display text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">
            Tips for best results
          </p>
          <ul className="space-y-2">
            {[
              {
                id: "tip-1",
                text: "Use PNG with transparent background for clean placement",
              },
              {
                id: "tip-2",
                text: "Higher resolution logos scale better across different image sizes",
              },
              {
                id: "tip-3",
                text: "SVG logos work great and scale perfectly to any size",
              },
              {
                id: "tip-4",
                text: "The logo will be sized proportionally based on your training preference",
              },
            ].map((tip, i) => (
              <li
                key={tip.id}
                className="flex items-start gap-2 text-xs text-muted-foreground"
              >
                <span className="font-mono-brand text-primary text-[10px] mt-0.5 flex-shrink-0">
                  {String(i + 1).padStart(2, "0")}.
                </span>
                <span>{tip.text}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
