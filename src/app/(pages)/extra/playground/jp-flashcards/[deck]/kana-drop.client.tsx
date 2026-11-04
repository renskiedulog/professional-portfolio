"use client";
import React, { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";
import { ChevronRight, RotateCcw, Heart } from "lucide-react";

type Group = { label: string; items: { char: string; romaji: string }[] };
type Faller = { id: number; char: string; row: number; x: number; y: number };
type Drag = { id: number; startX: number; startY: number; originX: number; originY: number; moved: boolean };

const LIVES = 3;
const MAX_BUCKETS = 4;
const TILE_PX = 56;          // matches w-14 / h-14
const TAP_SLOP_PX = 8;
const DONE = -1;             // bucket slot whose row is cleared and nothing is left to replace it

// Ramp with score: start gentle, cap so it stays playable.
const fallSpeed  = (sorted: number) => Math.min(0.08 + sorted * 0.004, 0.25); // area heights per second
const maxFalling = (sorted: number) => Math.min(2 + Math.floor(sorted / 10), 4);
const spawnGap   = (sorted: number) => Math.max(1.4 - sorted * 0.02, 0.6);    // seconds

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

// One bucket per label: ん joins the な row (both are "n row"), and the vowel row gets a readable name.
function toRows(groups: Group[]): Group[] {
  const byLabel = new Map<string, Group>();
  for (const g of groups) {
    const label = g.label === "— row" ? "vowels" : g.label;
    const row = byLabel.get(label);
    if (row) row.items = [...row.items, ...g.items];
    else byLabel.set(label, { label, items: g.items });
  }
  return [...byLabel.values()];
}

function shuffledIndices(n: number): number[] {
  const all = Array.from({ length: n }, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

// Every kana is played once: rows wait in `queue`, and `left[row]` holds that row's unsorted kana.
function freshGame(rows: Group[]) {
  const order = shuffledIndices(rows.length);
  return {
    fallers: [] as Faller[],
    buckets: order.slice(0, MAX_BUCKETS),
    queue: order.slice(MAX_BUCKETS),
    left: rows.map((r) => r.items.map((it) => it.char)),
    sorted: 0,
    lives: LIVES,
    nextId: 0,
    clock: 0,
    lastSpawn: -Infinity,
    held: null as number | null,
    selected: null as number | null,
    wrongId: null as number | null,
  };
}

const bestKey = (deck: string) => `jp-kana-drop-best-${deck}`;
function readBest(deck: string) {
  try { return Number(localStorage.getItem(bestKey(deck))) || 0; } catch { return 0; }
}
function writeBest(deck: string, value: number) {
  try { localStorage.setItem(bestKey(deck), String(value)); } catch { /* private mode etc. */ }
}

export default function KanaDropMode({ groups, deck, label, onBack }: {
  groups: Group[]; deck: string; label: string; onBack: () => void;
}) {
  const rows = useMemo(() => toRows(groups), [groups]);
  const total = useMemo(() => rows.reduce((n, r) => n + r.items.length, 0), [rows]);
  const g = useRef(freshGame(rows));
  const drag = useRef<Drag | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const bucketRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [, render] = useReducer((n: number) => n + 1, 0);
  const [over, setOver] = useState(false);
  const [runId, setRunId] = useState(0);
  const [best, setBest] = useState(() => readBest(deck));
  const [newBest, setNewBest] = useState(false);
  const [won, setWon] = useState(false);
  const [flash, setFlash] = useState<{ bucket: number; ok: boolean } | null>(null);
  const [missFlash, setMissFlash] = useState(false);

  const finish = useCallback(() => {
    const score = g.current.sorted;
    const isNew = score > best;
    setNewBest(isNew);
    if (isNew) { setBest(score); writeBest(deck, score); }
    setOver(true);
  }, [deck, best]);

  const loseLife = useCallback(() => {
    g.current.lives -= 1;
    if (g.current.lives <= 0) finish();
  }, [finish]);

  const spawn = useCallback(() => {
    const s = g.current;
    const falling = new Set(s.fallers.map((f) => f.char));
    const options = s.buckets
      .filter((r) => r !== DONE)
      .flatMap((r) => s.left[r].filter((c) => !falling.has(c)).map((char) => ({ char, row: r })));
    if (options.length === 0) return;
    const next = pick(options);
    // A few tries for an x that doesn't overlap a tile still near the top.
    let x = 0;
    for (let i = 0; i < 6; i++) {
      x = 12 + Math.random() * 76;
      if (!s.fallers.some((f) => f.y < 0.25 && Math.abs(f.x - x) < 18)) break;
    }
    s.fallers.push({ id: s.nextId++, char: next.char, row: next.row, x, y: 0 });
    s.lastSpawn = s.clock;
  }, []);

  // ── Game loop ──
  useEffect(() => {
    if (over) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05); // capped: a background tab never teleports tiles
      last = now;
      const s = g.current;
      const h = areaRef.current?.clientHeight || 400;
      const floor = 1 - TILE_PX / h;
      const speed = fallSpeed(s.sorted);
      s.clock += dt;

      let missed = 0;
      s.fallers = s.fallers.filter((f) => {
        if (f.id === s.held) return true;
        f.y += speed * dt;
        if (f.y < floor) return true;
        missed++;
        if (s.selected === f.id) s.selected = null;
        return false;
      });
      if (missed) {
        setMissFlash(true);
        setTimeout(() => setMissFlash(false), 350);
        for (let i = 0; i < missed && s.lives > 0; i++) loseLife();
        if (s.lives <= 0) return;
      }

      if (s.fallers.length < maxFalling(s.sorted) && s.clock - s.lastSpawn >= spawnGap(s.sorted)) spawn();

      render();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [over, runId, spawn, loseLife]);

  const drop = useCallback((id: number, bucket: number, origin?: { x: number; y: number }) => {
    const s = g.current;
    const f = s.fallers.find((t) => t.id === id);
    if (!f || s.lives <= 0) return;
    if (s.selected === id) s.selected = null;
    const ok = s.buckets[bucket] === f.row;
    setFlash({ bucket, ok });
    setTimeout(() => setFlash(null), 350);

    if (ok) {
      s.fallers = s.fallers.filter((t) => t.id !== id);
      s.sorted += 1;
      s.left[f.row] = s.left[f.row].filter((c) => c !== f.char);
      // Row cleared: the next queued row takes its bucket.
      if (s.left[f.row].length === 0) s.buckets[bucket] = s.queue.shift() ?? DONE;
      if (s.buckets.every((r) => r === DONE)) { setWon(true); finish(); }
    } else {
      // Bounce back to where it was grabbed and keep falling.
      if (origin) { f.x = origin.x; f.y = origin.y; }
      s.wrongId = id;
      setTimeout(() => { if (g.current.wrongId === id) g.current.wrongId = null; }, 400);
      loseLife();
    }
    render();
  }, [finish, loseLife]);

  // ── Pointer: drag a tile, or tap it to select ──
  const onPointerDown = (e: React.PointerEvent, f: Faller) => {
    if (drag.current || e.button !== 0) return; // primary button / touch / pen only
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    g.current.held = f.id;
    drag.current = { id: f.id, startX: e.clientX, startY: e.clientY, originX: f.x, originY: f.y, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const area = areaRef.current;
    if (!d || !area) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < TAP_SLOP_PX) return;
    d.moved = true;
    const f = g.current.fallers.find((t) => t.id === d.id);
    if (!f) return;
    const rect = area.getBoundingClientRect();
    f.x = Math.min(Math.max(((e.clientX - rect.left) / rect.width) * 100, 0), 100);
    f.y = (e.clientY - rect.top - TILE_PX / 2) / rect.height;
    render();
  };

  const endDrag = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const s = g.current;
    s.held = null;
    const f = s.fallers.find((t) => t.id === d.id);
    if (!f) return;

    if (!d.moved) {
      if (!cancelled) s.selected = s.selected === f.id ? null : f.id;
      render();
      return;
    }
    const hit = cancelled ? -1 : bucketRefs.current.findIndex((el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (hit >= 0) drop(f.id, hit, { x: d.originX, y: d.originY });
    else { f.x = d.originX; f.y = d.originY; render(); } // dropped outside any bucket: no penalty
  };

  const restart = () => {
    g.current = freshGame(rows);
    drag.current = null;
    setWon(false);
    setFlash(null);
    setMissFlash(false);
    setOver(false);
    setRunId((r) => r + 1);
  };

  if (rows.length < 2) return (
    <div className="min-h-[60dvh] flex flex-col items-center justify-center gap-6 text-center">
      <div className="text-4xl opacity-40">🗂️</div>
      <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
        Kana Drop needs at least two rows. Turn on more character sets and try again.
      </p>
      <button
        onClick={onBack}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-foreground text-background font-semibold text-sm transition-all hover:opacity-85 active:scale-[0.98]"
      >
        Change Mode <ChevronRight size={13} />
      </button>
    </div>
  );

  const s = g.current;

  if (over) {
    const isBest = newBest;
    return (
      <div className="min-h-[70dvh] flex flex-col items-center justify-center gap-10">
        <div className="text-center space-y-2">
          <div className="text-5xl mb-3">{won ? "🎌" : isBest ? "🏆" : s.sorted >= 10 ? "🎉" : "📚"}</div>
          <h2 className="text-2xl font-bold">{won ? "All Clear!" : "Game Over"}</h2>
          <p className="text-sm text-muted-foreground">{label} · Kana Drop{isBest ? " · new best!" : ""}</p>
        </div>
        <div className="flex gap-8 text-center">
          <div className="space-y-1">
            <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">{s.sorted}/{total}</div>
            <div className="text-xs text-muted-foreground">Sorted</div>
          </div>
          <div className="w-px bg-border self-stretch" />
          <div className="space-y-1">
            <div className="text-3xl font-bold">{best}</div>
            <div className="text-xs text-muted-foreground">Best</div>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={restart}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-border hover:border-foreground/40 font-semibold text-sm transition-all hover:-translate-y-px active:scale-[0.98]"
          >
            <RotateCcw size={13} /> Play Again
          </button>
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-foreground text-background font-semibold text-sm transition-all hover:opacity-85 active:scale-[0.98]"
          >
            Change Mode <ChevronRight size={13} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-md mx-auto w-full select-none">
      <div className="flex items-center justify-between">
        <div className="flex gap-1" aria-label={`${s.lives} lives left`}>
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart
              key={i}
              size={18}
              className={i < s.lives ? "fill-rose-500 text-rose-500" : "text-muted-foreground/30"}
            />
          ))}
        </div>
        <div className="flex gap-4 text-xs font-semibold tabular-nums">
          <span className="text-emerald-600 dark:text-emerald-400">{s.sorted}/{total} sorted</span>
          <span className="text-muted-foreground">best {best}</span>
        </div>
      </div>

      {/* Play area — tiles fall from top to the floor line */}
      <div
        ref={areaRef}
        className={`relative h-[55dvh] min-h-[320px] rounded-2xl border-2 border-b-4 transition-colors duration-200 ${
          missFlash ? "border-rose-400 bg-rose-50/60 dark:bg-rose-950/30" : "border-border bg-card"
        }`}
      >
        {s.fallers.map((f) => {
          const isHeld = s.held === f.id;
          const isSelected = s.selected === f.id;
          const isWrong = s.wrongId === f.id;
          return (
            <button
              key={f.id}
              onPointerDown={(e) => onPointerDown(e, f)}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => endDrag(e)}
              onPointerCancel={(e) => endDrag(e, true)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                s.selected = s.selected === f.id ? null : f.id;
                render();
              }}
              aria-pressed={isSelected}
              aria-label={`Kana ${f.char}`}
              style={{ left: `${f.x}%`, top: `${f.y * 100}%`, touchAction: "none" }}
              className={`absolute -translate-x-1/2 w-14 h-14 rounded-xl border-2 jp-char text-3xl font-medium flex items-center justify-center cursor-grab active:cursor-grabbing ${
                isHeld ? "z-20 scale-110 shadow-lg" : "z-10"
              } ${
                isWrong
                  ? "border-rose-400 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300"
                  : isSelected
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background hover:border-foreground/40"
              }`}
            >
              {f.char}
            </button>
          );
        })}
      </div>

      {/* Buckets */}
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${s.buckets.length}, minmax(0, 1fr))` }}>
        {s.buckets.map((row, i) => {
          const fl = flash?.bucket === i ? flash : null;
          const done = row === DONE;
          return (
            <button
              key={i}
              ref={(el) => { bucketRefs.current[i] = el; }}
              onClick={() => { if (s.selected !== null && !drag.current) drop(s.selected, i); }}
              className={`h-20 rounded-b-2xl rounded-t-md border-2 border-t-4 flex flex-col items-center justify-center gap-0.5 transition-colors duration-200 ${
                done && !fl
                  ? "border-dashed border-border text-muted-foreground/50"
                  : fl?.ok
                  ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
                  : fl
                  ? "border-rose-400 bg-rose-50 dark:bg-rose-950/50"
                  : s.selected !== null
                  ? "border-foreground/50 bg-foreground/[0.04]"
                  : "border-border bg-card"
              }`}
            >
              <span className="jp-mono font-semibold">{done ? "✓ done" : rows[row].label}</span>
            </button>
          );
        })}
      </div>

      <p className="text-center text-[11px] text-muted-foreground/50 tracking-wider">
        CLEAR A ROW AND THE NEXT ONE TAKES ITS BUCKET · DRAG OR TAP, THEN TAP A BUCKET
      </p>
    </div>
  );
}
