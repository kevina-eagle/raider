import { isLevel, isSizeText, isUnit, type MirrorWidth, type RaidLevel, type Unit } from "./raid.ts";

/** Everything the calculator remembers, and everything a share link carries. */
export type Settings = {
  level: RaidLevel;
  driveCount: number;
  sizeText: string;
  driveUnit: Unit;
  spares: number;
  groups: number;
  mirrorWidth: MirrorWidth;
  reservePct: number;
  iops: number;
  seqMBps: number;
  rebuildMBps: number;
  ureExponent: number;
  afrPct: number;
  replaceHours: number;
  fillPct: number;
  rebuildSpeedPct: number;
};

type CoreFields = Pick<Settings, "level" | "driveCount" | "spares" | "sizeText" | "driveUnit">;

/**
 * A decoded link. Links made before a setting existed don't carry it; the
 * caller fills what is missing from its own defaults.
 */
export type SharedSettings = CoreFields & Partial<Settings>;

type NumericKey = Exclude<keyof Settings, keyof CoreFields>;

/**
 * Bounds for the numeric fields after the core five, in token order. New
 * fields only ever go on the end, so older links stay readable.
 */
const EXTRA_FIELDS: readonly { key: NumericKey; min: number; max: number; integer: boolean }[] = [
  { key: "groups", min: 2, max: 80, integer: true },
  { key: "mirrorWidth", min: 2, max: 3, integer: true },
  { key: "reservePct", min: 0, max: 90, integer: false },
  { key: "iops", min: 0, max: 5_000_000, integer: false },
  { key: "seqMBps", min: 1, max: 100_000, integer: false },
  { key: "rebuildMBps", min: 1, max: 100_000, integer: false },
  { key: "ureExponent", min: 12, max: 20, integer: true },
  { key: "afrPct", min: 0, max: 20, integer: false },
  // Added after the first full-settings links.
  { key: "replaceHours", min: 0, max: 2000, integer: false },
  { key: "fillPct", min: 1, max: 100, integer: false },
  // Added with the rebuild-load setting.
  { key: "rebuildSpeedPct", min: 10, max: 100, integer: false },
];

const CORE_COUNT = 5;

/** Field counts links have been written with: core only, then each extension. */
const KNOWN_LENGTHS = [CORE_COUNT, CORE_COUNT + 8, CORE_COUNT + 10, CORE_COUNT + EXTRA_FIELDS.length];

export function encodeShare(settings: Settings): string {
  const payload = [
    settings.level,
    settings.driveCount,
    settings.spares,
    settings.sizeText,
    settings.driveUnit,
    ...EXTRA_FIELDS.map((field) => settings[field.key]),
  ].join("|");
  return btoa(payload).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeShare(token: string): SharedSettings | null {
  let payload: string;
  try {
    const pad = token.length % 4 === 0 ? "" : "=".repeat(4 - (token.length % 4));
    payload = atob(token.replace(/-/g, "+").replace(/_/g, "/") + pad);
  } catch {
    return null;
  }
  const parts = payload.split("|");
  if (!KNOWN_LENGTHS.includes(parts.length)) return null;

  const [level, drives, spares, size, unit] = parts;
  const driveCount = Number(drives);
  const spareCount = Number(spares);
  if (!isLevel(level) || !isUnit(unit)) return null;
  if (!Number.isInteger(driveCount) || driveCount < 1 || driveCount > 240) return null;
  if (!Number.isInteger(spareCount) || spareCount < 0 || spareCount >= driveCount) return null;
  if (!isSizeText(size)) return null;
  const shared: SharedSettings = { level, driveCount, spares: spareCount, sizeText: size, driveUnit: unit };

  const present = EXTRA_FIELDS.slice(0, parts.length - CORE_COUNT);
  for (const [index, field] of present.entries()) {
    const text = parts[CORE_COUNT + index];
    if (!/^\d+(\.\d+)?$/.test(text)) return null;
    const value = Number(text);
    if (value < field.min || value > field.max) return null;
    if (field.integer && !Number.isInteger(value)) return null;
    if (field.key === "mirrorWidth") shared.mirrorWidth = value === 3 ? 3 : 2;
    else shared[field.key] = value;
  }
  return shared;
}
