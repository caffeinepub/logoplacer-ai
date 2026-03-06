import { Toaster } from "@/components/ui/sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Brain, ImageIcon, Images, Layers } from "lucide-react";
import { useState } from "react";
import GalleryTab from "./components/GalleryTab";
import LogoTab from "./components/LogoTab";
import ProcessTab from "./components/ProcessTab";
import TrainTab from "./components/TrainTab";

export default function App() {
  const [activeTab, setActiveTab] = useState("train");

  return (
    <div className="min-h-screen bg-background grid-bg scanline">
      {/* Header */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-primary/20 border border-primary/40 flex items-center justify-center glow-cyan">
              <img
                src="/assets/generated/logo-placement-icon-transparent.dim_120x120.png"
                alt="LogoAI"
                className="w-5 h-5 object-contain"
              />
            </div>
            <div>
              <h1 className="font-display text-sm font-bold tracking-tight text-foreground leading-none">
                Logo<span className="text-primary glow-cyan-text">Placer</span>
              </h1>
              <p className="font-mono-brand text-[9px] text-muted-foreground tracking-widest uppercase leading-none mt-0.5">
                AI Automation
              </p>
            </div>
          </div>

          <div className="ml-auto hidden sm:flex items-center gap-1.5">
            <StatusPill
              label="train"
              storageKey="logoTrainingRegions"
              color="cyan"
            />
            <StatusPill label="logo" storageKey="logoImage" color="green" />
            <StatusPill
              label="pref"
              storageKey="logoPlacementPref"
              color="amber"
            />
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid grid-cols-4 w-full max-w-xl mb-8 bg-card border border-border/60 p-1 h-auto gap-1">
            <TabsTrigger
              value="train"
              data-ocid="train.tab"
              className="flex items-center gap-1.5 font-display text-xs font-semibold py-2 data-[state=active]:bg-primary/20 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/40"
            >
              <Brain className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Train</span>
            </TabsTrigger>
            <TabsTrigger
              value="logo"
              data-ocid="logo.tab"
              className="flex items-center gap-1.5 font-display text-xs font-semibold py-2 data-[state=active]:bg-primary/20 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/40"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logo</span>
            </TabsTrigger>
            <TabsTrigger
              value="process"
              data-ocid="process.tab"
              className="flex items-center gap-1.5 font-display text-xs font-semibold py-2 data-[state=active]:bg-primary/20 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/40"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Process</span>
            </TabsTrigger>
            <TabsTrigger
              value="gallery"
              data-ocid="gallery.tab"
              className="flex items-center gap-1.5 font-display text-xs font-semibold py-2 data-[state=active]:bg-primary/20 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/40"
            >
              <Images className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Gallery</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="train" className="mt-0">
            <TrainTab />
          </TabsContent>
          <TabsContent value="logo" className="mt-0">
            <LogoTab />
          </TabsContent>
          <TabsContent value="process" className="mt-0">
            <ProcessTab />
          </TabsContent>
          <TabsContent value="gallery" className="mt-0">
            <GalleryTab />
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 mt-12 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <p className="text-center font-mono-brand text-[10px] text-muted-foreground tracking-widest uppercase">
            © {new Date().getFullYear()}. Built with{" "}
            <span className="text-primary">♥</span> using{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              caffeine.ai
            </a>
          </p>
        </div>
      </footer>

      <Toaster
        theme="dark"
        toastOptions={{
          classNames: {
            toast: "bg-card border-border font-sans text-sm",
            success: "border-primary/40",
            error: "border-destructive/40",
          },
        }}
      />
    </div>
  );
}

/* ─── Status Pill ──────────────────────────────────────────────── */
function StatusPill({
  label,
  storageKey,
  color,
}: {
  label: string;
  storageKey: string;
  color: "cyan" | "green" | "amber";
}) {
  const exists = !!localStorage.getItem(storageKey);
  const colorMap = {
    cyan: exists
      ? "bg-primary/20 text-primary border-primary/40"
      : "bg-muted text-muted-foreground border-border/40",
    green: exists
      ? "bg-green-500/20 text-green-400 border-green-500/40"
      : "bg-muted text-muted-foreground border-border/40",
    amber: exists
      ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
      : "bg-muted text-muted-foreground border-border/40",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono-brand text-[9px] font-semibold uppercase tracking-widest transition-colors ${colorMap[color]}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${exists ? "bg-current" : "bg-current opacity-40"}`}
      />
      {label}
    </span>
  );
}
