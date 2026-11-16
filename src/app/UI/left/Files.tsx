"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  FileImage,
  Folder,
  FolderOpen,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type FileItem = { name: string; src: string };
type Category = { title: string; files: FileItem[] };

// Dummy placeholders for now; swap the images in public/files/<category>/ for real ones.
const file = (folder: string, name: string): FileItem => ({
  name,
  src: `/files/${folder}/${name}.png`,
});

const categories: Category[] = [
  {
    title: "Resume",
    files: ["resume", "cv"].map((n) => file("resume", n)),
  },
  {
    title: "Certificates",
    files: [
      "ojt-certificate",
      "web-dev-certificate",
      "sanity-certificate",
      "react-course",
      "nextjs-course",
      "typescript-course",
    ].map((n) => file("certificates", n)),
  },
  {
    title: "Achievements",
    files: [
      "deans-list",
      "best-capstone",
      "hackathon-winner",
      "academic-scholarship",
      "city-scholarship",
      "js-meetup-2024",
      "dev-conference",
    ].map((n) => file("achievements", n)),
  },
];

const Files = () => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [preview, setPreview] = useState<FileItem | null>(null);
  const category = categories[active];

  const openFolder = (idx: number) => {
    setActive(idx);
    setPreview(null);
    setOpen(true);
  };

  return (
    <div>
      <h2 className="font-bold text-primary/90">Files</h2>
      <div className="grid grid-cols-3 gap-x-2 gap-y-3 mt-2">
        {categories.map((cat, idx) => (
          <button
            key={cat.title}
            type="button"
            onClick={() => openFolder(idx)}
            className="flex flex-col items-center group w-full"
          >
            <Folder
              size={44}
              strokeWidth={1.25}
              className="text-primary group-hover:hidden"
            />
            <FolderOpen
              size={44}
              strokeWidth={1.25}
              className="text-primary hidden group-hover:block"
            />
            <span className="text-muted-foreground text-xs font-semibold text-center group-hover:text-primary transition-colors">
              {cat.title}
            </span>
          </button>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl w-[calc(100%-2rem)] p-0 gap-0 overflow-hidden rounded-lg">
          {/* Title bar: path breadcrumb */}
          <div className="flex items-center gap-1 border-b px-4 py-3 pr-12 text-sm">
            {preview && (
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Back to folder"
                className="mr-1 rounded p-1 hover:bg-muted"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <DialogTitle className="flex items-center gap-1 text-sm font-semibold">
              <span className="text-muted-foreground">Files</span>
              <ChevronRight size={14} className="text-muted-foreground" />
              <button
                type="button"
                onClick={() => setPreview(null)}
                className={cn(preview && "text-muted-foreground hover:text-primary")}
              >
                {category.title}
              </button>
              {preview && (
                <>
                  <ChevronRight size={14} className="text-muted-foreground" />
                  <span className="truncate">{preview.name}</span>
                </>
              )}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Files in the {category.title} folder
            </DialogDescription>
          </div>

          <div className="flex h-[70vh] max-h-[520px]">
            {/* Sidebar: folders */}
            <nav className="hidden sm:block w-44 shrink-0 border-r p-2 space-y-0.5 overflow-y-auto">
              {categories.map((cat, idx) => {
                const isActive = idx === active;
                const Icon = isActive ? FolderOpen : Folder;
                return (
                  <button
                    key={cat.title}
                    type="button"
                    onClick={() => {
                      setActive(idx);
                      setPreview(null);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-left",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-primary"
                    )}
                  >
                    <Icon size={16} strokeWidth={1.5} />
                    <span className="flex-1 truncate">{cat.title}</span>
                    <span className="text-xs opacity-70">{cat.files.length}</span>
                  </button>
                );
              })}
            </nav>

            {/* Main pane: file grid or preview */}
            <div className="flex-1 overflow-y-auto">
              {preview ? (
                <div className="flex h-full flex-col">
                  <div className="relative flex-1 bg-muted/40">
                    <Image
                      src={preview.src}
                      alt={preview.name}
                      fill
                      sizes="(min-width: 768px) 600px, 100vw"
                      className="object-contain p-4"
                    />
                  </div>
                  <div className="flex items-center justify-between border-t px-4 py-2 text-xs text-muted-foreground">
                    <span className="truncate">{preview.name}.png</span>
                    <a
                      href={preview.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 hover:text-primary"
                    >
                      Open full size <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4">
                  {category.files.map((f) => (
                    <button
                      key={f.src}
                      type="button"
                      onClick={() => setPreview(f)}
                      className="group flex flex-col gap-1.5 rounded-md p-1.5 text-left hover:bg-muted"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded border bg-muted/40">
                        <Image
                          src={f.src}
                          alt={f.name}
                          fill
                          sizes="200px"
                          className="object-cover grayscale transition group-hover:grayscale-0"
                        />
                      </div>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground group-hover:text-primary">
                        <FileImage size={12} className="shrink-0" />
                        <span className="truncate">{f.name}.png</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Status bar */}
          <div className="border-t px-4 py-1.5 text-xs text-muted-foreground">
            {category.files.length} items
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Files;
