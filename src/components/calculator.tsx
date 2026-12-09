import { useEffect, useId, useMemo, useRef, useState, type InputHTMLAttributes } from "react";
import { useRouter } from "@tanstack/react-router";
import { AlertTriangle, Check, ChevronDown, Link, Minus, Moon, Plus, Sun } from "lucide-react";
import {
  LEVELS,
  PROFILES,
  calculate,
  cellRole,
  coerce,
  compare,
  convertSizeText,
  familyOf,
  formatBoth,
  formatBytes,
  formatChance,
  formatChanceShort,
  formatDuration,
  formatIops,
  formatNumber,
  formatPercent,
  formatRate,
  groupOptions,
  isLevel,
  isUnit,
  matchingProfile,
  mirrorOptions,
  profileById,
  SIZE_INPUT_PATTERN,
  stripeRows,
  survivesLabel,
  type Calculation,
  type Inputs,
  type MirrorWidth,
  type RaidLevel,
  type Unit,
} from "@/lib/raid";
import { encodeShare, type SharedSettings, type Settings } from "@/lib/share";

const STORAGE_KEY = "raid-calculator-v1";
const THEME_KEY = "raid-calculator-theme";

type Theme = "dark" | "light";

type Saved = Settings;

const DEFAULT_PROFILE = PROFILES[0];

const DEFAULTS: Saved = {
  level: "raid6",
  driveCount: 12,
  sizeText: "8",
  driveUnit: "TB",
  spares: 0,
  groups: 2,
  mirrorWidth: 2,
  reservePct: 0,
  iops: DEFAULT_PROFILE.iops,
  seqMBps: DEFAULT_PROFILE.seqMBps,
  rebuildMBps: DEFAULT_PROFILE.rebuildMBps,
  ureExponent: DEFAULT_PROFILE.ureExponent,
  afrPct: DEFAULT_PROFILE.afrPct,
  replaceHours: 24,
  fillPct: 50,
  rebuildSpeedPct: 100,
};

const LOAD_PRESETS = [
  { value: 100, label: "Idle" },
  { value: 75, label: "Light" },
  { value: 50, label: "Busy" },
  { value: 25, label: "Heavy" },
];

const REPLACE_PRESETS = [
  { value: 4, label: "4 hr" },
  { value: 24, label: "1 day" },
  { value: 72, label: "3 days" },
  { value: 168, label: "1 week" },
];
const FILL_PRESETS = [25, 50, 80, 100].map((pct) => ({ value: pct, label: `${pct}%` }));

function isZfs(level: RaidLevel): boolean {
  return level === "raidz1" || level === "raidz2" || level === "raidz3";
}

type LayoutChoice = {
  kind: "groups" | "mirrors";
  label: string;
  options: { value: number; label: string }[];
  value: number;
};

/** The group count (RAID 50/60) or mirror width (RAID 10) to offer, when there is a real choice. */
function layoutChoiceFor(level: RaidLevel, active: number, effective: Inputs): LayoutChoice | null {
  if (level === "raid10") {
    const widths = mirrorOptions(active);
    if (widths.length < 2) return null;
    return {
      kind: "mirrors",
      label: "Copies of each drive",
      options: widths.map((width) => ({ value: width, label: `${width}-way` })),
      value: effective.mirrorWidth,
    };
  }
  if (level === "raid50" || level === "raid60") {
    const counts = groupOptions(level, active);
    if (counts.length < 2) return null;
    return {
      kind: "groups",
      label: `${level === "raid50" ? "RAID 5" : "RAID 6"} groups`,
      options: counts.map((count) => ({ value: count, label: `${count} × ${active / count}` })),
      value: effective.groups,
    };
  }
  return null;
}

/** Level gets a little more room than the four figures beside it. */
const COMPARE_COLUMNS =
  "grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] sm:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))]";

const RESERVE_PRESETS = [0, 5, 10, 20];
const URE_PRESETS = [14, 15, 16, 17];
/** While a number is being typed, wait this long after the last key before updating results. */
const TYPING_SETTLE_MS = 400;

function toInputs(saved: Saved): Inputs {
  const size = Number(saved.sizeText);
  return {
    level: saved.level,
    driveCount: saved.driveCount,
    driveSize: Number.isFinite(size) ? size : 0,
    driveUnit: saved.driveUnit,
    spares: saved.spares,
    groups: saved.groups,
    mirrorWidth: saved.mirrorWidth,
    reservePct: saved.reservePct,
    iops: saved.iops,
    seqMBps: saved.seqMBps,
    rebuildMBps: saved.rebuildMBps,
    ureExponent: saved.ureExponent,
    afrPct: saved.afrPct,
    replaceHours: saved.replaceHours,
    fillPct: saved.fillPct,
    rebuildSpeedPct: saved.rebuildSpeedPct,
  };
}

function loadSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Saved>;
    if (!isLevel(parsed.level) || !isUnit(parsed.driveUnit)) return null;
    if (typeof parsed.sizeText !== "string") return null;
    return {
      ...DEFAULTS,
      ...parsed,
      level: parsed.level,
      driveUnit: parsed.driveUnit,
      mirrorWidth: parsed.mirrorWidth === 3 ? 3 : 2,
    };
  } catch {
    return null;
  }
}

export function Calculator({ shared = null }: { shared?: SharedSettings | null }) {
  const router = useRouter();
  // `saved` is what the user chose. A group count or mirror width that does
  // not fit the current drive count stays as chosen; `calculate` uses the
  // nearest layout that fits, and the choice comes back if the count does.
  const [saved, setSaved] = useState<Saved>(DEFAULTS);
  const [hydrated, setHydrated] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [failedLink, setFailedLink] = useState<string | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const [theme, setTheme] = useState<Theme>("light");
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);

  useEffect(() => {
    const stored = loadSaved();
    const next = shared ? { ...(stored ?? DEFAULTS), ...shared } : (stored ?? DEFAULTS);
    setSaved(next);
    setHydrated(true);
    setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
    if (shared) {
      // Keep the shared settings, then drop the token from the address bar.
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      void router.navigate({ to: "/", replace: true });
    }
  }, [shared, router]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }, [saved, hydrated]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const inputs = useMemo(() => toInputs(saved), [saved]);
  const effective = useMemo(() => coerce(inputs), [inputs]);
  const calc = useMemo(() => calculate(inputs), [inputs]);
  const rows = useMemo(() => compare(inputs), [inputs]);
  const active = effective.driveCount - effective.spares;
  const profile = matchingProfile(inputs);
  const layoutChoice = layoutChoiceFor(saved.level, active, effective);

  function toggleTheme() {
    const next: Theme = theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", next === "light" ? "#f3f5f7" : "#0c0e11");
    setTheme(next);
  }

  function patch(partial: Partial<Saved>) {
    setSaved((current) => ({ ...current, ...partial }));
  }

  function applyProfile(id: string) {
    const driveProfile = profileById(id);
    if (!driveProfile) return;
    patch({
      iops: driveProfile.iops,
      seqMBps: driveProfile.seqMBps,
      rebuildMBps: driveProfile.rebuildMBps,
      ureExponent: driveProfile.ureExponent,
      afrPct: driveProfile.afrPct,
    });
  }

  function changeUnit(next: Unit) {
    setSaved((current) => {
      const sizeText = convertSizeText(current.sizeText, current.driveUnit, next);
      // Too small (or too large) to show in the new unit: keep the old one
      // rather than wiping the size.
      if (sizeText === null) return current;
      return { ...current, driveUnit: next, sizeText };
    });
  }

  async function copyLink() {
    // Share the layout on screen, not a group count that does not fit.
    const token = encodeShare({
      ...saved,
      driveCount: effective.driveCount,
      spares: effective.spares,
      groups: effective.groups,
      mirrorWidth: effective.mirrorWidth,
    });
    const href = router.buildLocation({ to: "/$share", params: { share: token } }).href;
    const url = new URL(href, window.location.origin).href;
    window.clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(url);
      setFailedLink(null);
      setCopyState("copied");
      copyTimer.current = window.setTimeout(() => setCopyState("idle"), 1600);
    } catch {
      // No clipboard access (an http page, or permission refused): show the
      // link so it can be copied by hand.
      setFailedLink(url);
      setCopyState("failed");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">RAID calculator</h1>
          <p className="mt-1 text-sm text-muted">
            Usable capacity, how many failures the set can take, and what a rebuild actually risks.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            className="motion inline-flex h-11 items-center gap-2 rounded-md border border-line px-3 text-sm text-muted hover:border-line-strong hover:text-foreground"
          >
            {theme === "light" ? (
              <Moon className="size-4" aria-hidden="true" />
            ) : (
              <Sun className="size-4" aria-hidden="true" />
            )}
            {theme === "light" ? "Dark" : "Light"}
          </button>
          <button
            type="button"
            onClick={() => setSaved(DEFAULTS)}
            className="motion h-11 shrink-0 rounded-md border border-line px-3 text-sm text-muted hover:border-line-strong hover:text-foreground"
          >
            Reset
          </button>
        </div>
      </header>

      {/* Hidden until saved settings load, so the defaults never flash first. */}
      <div className={"flex flex-col gap-4" + (hydrated ? "" : " invisible")} aria-busy={!hydrated}>
          <ResultHero
            saved={saved}
            calc={calc}
            onCopy={copyLink}
            copyState={copyState}
            failedLink={failedLink}
          />
          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-medium text-foreground">Drives</h2>
            <div className="mt-3 grid items-start gap-4 md:grid-cols-3">
              <Stepper
                label="Drive count"
                value={saved.driveCount}
                min={1}
                max={240}
                onChange={(driveCount) =>
                  // Spares must leave at least one active drive.
                  setSaved((current) => ({
                    ...current,
                    driveCount,
                    spares: Math.min(current.spares, Math.max(0, driveCount - 1)),
                  }))
                }
              />
              <Stepper
                label="Hot spares"
                hint={`${active} active`}
                value={saved.spares}
                min={0}
                max={Math.max(0, saved.driveCount - 1)}
                onChange={(spares) => patch({ spares })}
              />
              <div className="min-w-0">
                <label htmlFor="drive-size" className="flex h-5 items-center text-xs text-subtle">
                  Capacity each
                </label>
                <div className="mt-2 flex h-11 overflow-hidden rounded-md border border-line bg-background">
                  <DraftInput
                    id="drive-size"
                    inputMode="decimal"
                    value={saved.sizeText}
                    allow={(next) => SIZE_INPUT_PATTERN.test(next)}
                    onCommit={(sizeText) => patch({ sizeText })}
                    className="h-full min-w-0 flex-1 bg-transparent px-3 font-mono text-sm leading-5 text-foreground outline-none"
                  />
                  <label className="sr-only" htmlFor="drive-unit">
                    Unit
                  </label>
                  <div className="relative h-full shrink-0 border-l border-line">
                    <select
                      id="drive-unit"
                      value={saved.driveUnit}
                      onChange={(event) => changeUnit(event.target.value as Unit)}
                      className="h-full appearance-none bg-transparent py-0 pr-8 pl-3 font-mono text-sm leading-5 text-foreground outline-none"
                    >
                      {(["TB", "GB", "PB", "TiB", "GiB", "PiB"] as const).map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-muted"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </div>
            {layoutChoice ? (
              <div className="mt-4">
                <ChoiceRow
                  label={layoutChoice.label}
                  options={layoutChoice.options}
                  value={layoutChoice.value}
                  onPick={(value) =>
                    patch(layoutChoice.kind === "groups" ? { groups: value } : { mirrorWidth: value as MirrorWidth })
                  }
                />
              </div>
            ) : null}
          </section>

          <CompareCard
            rows={rows}
            unit={saved.driveUnit}
            selected={saved.level}
            onPick={(level, groups, mirrorWidth) => patch({ level, groups, mirrorWidth })}
          />
          {calc.ok ? (
            <>
              <LayoutCard saved={saved} calc={calc} />
              <PerformanceCard saved={saved} calc={calc} />
              <RiskCard saved={saved} calc={calc} />
            </>
          ) : null}

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-medium text-foreground">Drive profile</h2>
            <p className="mt-1 text-xs text-subtle">Fills the performance and failure assumptions.</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PROFILES.map((item) => {
                const selected = profile?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => applyProfile(item.id)}
                    className={
                      "motion min-h-11 rounded-md border px-3 py-2 text-left " +
                      (selected
                        ? "border-line-strong bg-elevated"
                        : "border-line bg-background hover:border-line-strong")
                    }
                  >
                    <span className="block text-sm text-foreground">{item.label}</span>
                    <span className="block text-xs text-subtle">{item.detail}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-expanded={assumptionsOpen}
              onClick={() => setAssumptionsOpen((open) => !open)}
              className="motion mt-4 h-11 w-full rounded-md border border-line text-sm text-muted hover:border-line-strong hover:text-foreground"
            >
              {assumptionsOpen ? "Hide assumptions" : "Edit assumptions"}
            </button>

            {assumptionsOpen ? (
              <div className="mt-4 flex flex-col gap-4">
                <NumberEdit
                  id="iops"
                  label="Random IOPS / drive"
                  value={saved.iops}
                  min={0}
                  max={5_000_000}
                  onChange={(iops) => patch({ iops })}
                />
                <NumberEdit
                  id="seq"
                  label="Sequential MB/s / drive"
                  value={saved.seqMBps}
                  min={1}
                  max={100_000}
                  onChange={(seqMBps) => patch({ seqMBps })}
                />
                <NumberEdit
                  id="rebuild"
                  label="Rebuild MB/s"
                  value={saved.rebuildMBps}
                  min={1}
                  max={100_000}
                  onChange={(rebuildMBps) => patch({ rebuildMBps })}
                />
                <div>
                  <p className="text-xs text-subtle">Unrecoverable read error</p>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {URE_PRESETS.map((exp) => {
                      const selected = saved.ureExponent === exp;
                      return (
                        <button
                          key={exp}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => patch({ ureExponent: exp })}
                          className={
                            "motion h-11 rounded-md border font-mono text-xs " +
                            (selected
                              ? "border-line-strong bg-elevated text-foreground"
                              : "border-line bg-background text-muted")
                          }
                        >
                          10^{exp}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <NumberEdit
                  id="afr"
                  label="Annual failure rate %"
                  value={saved.afrPct}
                  min={0}
                  max={20}
                  decimals
                  onChange={(afrPct) => patch({ afrPct })}
                />
                <PresetPicker
                  label="Array load during a rebuild"
                  options={LOAD_PRESETS}
                  value={saved.rebuildSpeedPct}
                  onPick={(rebuildSpeedPct) => patch({ rebuildSpeedPct })}
                  note={`A rebuild shares the drives with normal work. ${
                    saved.rebuildSpeedPct < 100
                      ? `At this load it gets ${formatNumber(saved.rebuildSpeedPct)}% of the rebuild speed.`
                      : "Idle assumes it gets the full rebuild speed."
                  } Busy arrays often rebuild 2–4× slower.`}
                />
                <PresetPicker
                  label="Time to replace a failed drive"
                  options={REPLACE_PRESETS}
                  value={saved.replaceHours}
                  onPick={(replaceHours) => patch({ replaceHours })}
                  note={
                    saved.spares > 0
                      ? "Not used now: a hot spare starts the rebuild at once."
                      : "Until it is swapped, the array waits degraded. A hot spare skips this wait."
                  }
                />
                {isZfs(saved.level) ? (
                  <PresetPicker
                    label="Pool fill"
                    options={FILL_PRESETS}
                    value={saved.fillPct}
                    onPick={(fillPct) => patch({ fillPct })}
                    note="A ZFS resilver copies only stored data, so a fuller pool takes longer to rebuild."
                  />
                ) : null}
                <div>
                  <p className="text-xs text-subtle">Capacity held back</p>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {RESERVE_PRESETS.map((pct) => {
                      const selected = saved.reservePct === pct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => patch({ reservePct: pct })}
                          className={
                            "motion h-11 rounded-md border font-mono text-sm " +
                            (selected
                              ? "border-line-strong bg-elevated text-foreground"
                              : "border-line bg-background text-muted")
                          }
                        >
                          {pct}%
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-subtle">5% is a typical ext reserve. 20% is a ZFS fill target.</p>
                </div>
              </div>
            ) : null}
          </section>
      </div>
    </div>
  );
}

function ResultHero({
  saved,
  calc,
  onCopy,
  copyState,
  failedLink,
}: {
  saved: Saved;
  calc: Calculation;
  onCopy: () => void;
  copyState: "idle" | "copied" | "failed";
  failedLink: string | null;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-foreground">Usable</h2>
        <button
          type="button"
          onClick={onCopy}
          className="motion inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-accent px-3 text-sm font-medium text-accent-foreground hover:opacity-90"
        >
          {copyState === "copied" ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Link className="size-4" aria-hidden="true" />
          )}
          {copyState === "copied" ? "Copied" : "Copy link"}
        </button>
      </div>
      {copyState === "failed" && failedLink ? (
        <div className="mt-3 rounded-lg border border-line bg-background p-3">
          <p className="flex items-center gap-2 text-sm text-muted">
            <AlertTriangle className="size-4 shrink-0 text-warn" aria-hidden="true" />
            This browser would not let the page copy. Copy the link yourself:
          </p>
          <input
            readOnly
            aria-label="Share link"
            value={failedLink}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-3 font-mono text-xs text-foreground"
          />
        </div>
      ) : null}
      {calc.ok ? (
        <HeroFigures saved={saved} calc={calc} />
      ) : (
        <p className="mt-3 max-w-md text-sm text-muted">{calc.reason}</p>
      )}

      {calc.ok ? (
        <>
          <CapacityBar calc={calc} unit={saved.driveUnit} />
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Survives" value={survivesLabel(calc.guaranteedFaults, calc.bestCaseFaults)} />
            <Stat label="Of raw" value={formatPercent(calc.efficiencyOfRaw)} />
            <Stat label="Write penalty" value={`×${calc.writePenalty}`} />
            <Stat
              label="Rebuild"
              value={calc.canRebuild ? formatDuration(calc.rebuildSeconds) : "None"}
            />
          </dl>
          <p className="mt-4 text-sm text-muted">{calc.faultSummary}</p>
        </>
      ) : null}
    </section>
  );
}

function HeroFigures({ saved, calc }: { saved: Saved; calc: Extract<Calculation, { ok: true }> }) {
  const usable = formatBoth(calc.usableBytes, saved.driveUnit);
  const formula = `${formatNumber(calc.dataDrives)} × ${saved.sizeText || "0"} ${saved.driveUnit}`;
  return (
    <div className="mt-2">
      <p className="font-mono text-3xl font-medium tracking-tight text-foreground tabular-nums">{usable.primary}</p>
      <p className="mt-1 font-mono text-sm text-muted tabular-nums">
        {usable.secondary}
        {saved.reservePct > 0 ? ` after ${formatNumber(saved.reservePct)}% held back` : ""}
      </p>
      <p className="mt-2 text-sm text-subtle">
        {formula} of data
        {calc.zfsPaddingBytes != null && calc.zfsSlopBytes != null
          ? `, less ${formatBytes(calc.zfsPaddingBytes + calc.zfsSlopBytes, familyOf(saved.driveUnit))} ZFS overhead`
          : ""}
        {calc.zfsFillBytes != null && saved.reservePct < 20
          ? `. At an 80% ZFS fill: ${formatBytes(calc.zfsFillBytes, familyOf(saved.driveUnit))}`
          : ""}
      </p>
    </div>
  );
}

function CapacityBar({ calc, unit }: { calc: Extract<Calculation, { ok: true }>; unit: Unit }) {
  const total = calc.rawBytes || 1;
  const family = familyOf(unit);
  const segments = [
    { key: "usable", className: "bg-bar", bytes: calc.usableBytes, label: "Usable" },
    { key: "reserve", className: "bg-bar-soft", bytes: calc.reserveBytes, label: "Held back" },
    { key: "protection", className: "bg-bar-blue", bytes: calc.protectionBytes, label: "Parity / mirror" },
    {
      key: "zfs",
      className: "bg-bar-soft",
      bytes: (calc.zfsPaddingBytes ?? 0) + (calc.zfsSlopBytes ?? 0),
      label: "ZFS padding and reserve",
    },
    { key: "spare", className: "bg-bar-blue-soft", bytes: calc.spareBytes, label: "Hot spare" },
  ].filter((segment) => segment.bytes > 0);

  return (
    <div className="mt-5">
      <div className="flex h-3 overflow-hidden rounded-full bg-elevated" aria-hidden="true">
        {segments.map((segment) => (
          <div
            key={segment.key}
            className={segment.className}
            style={{ width: `${(segment.bytes / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-muted">
              <span className={`h-2 w-2 rounded-full ${segment.className}`} aria-hidden="true" />
              {segment.label}
            </span>
            <span className="font-mono text-foreground tabular-nums">{formatBytes(segment.bytes, family)}</span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 border-t border-line pt-2 text-sm">
          <span className="text-muted">Raw installed</span>
          <span className="font-mono text-foreground tabular-nums">{formatBytes(calc.rawBytes, family)}</span>
        </li>
      </ul>
    </div>
  );
}

function LayoutCard({ saved, calc }: { saved: Saved; calc: Extract<Calculation, { ok: true }> }) {
  const showGrid = calc.active > 0 && calc.active <= 36;
  const rows = stripeRows(saved.level, calc.active);

  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-sm font-medium text-foreground">Stripe map</h2>
      <p className="mt-1 text-sm text-muted">{calc.arrangement}. Letters are one stripe cycle, not dedicated disks.</p>
      {showGrid ? (
        <div className="mt-4 max-w-full overflow-x-auto rounded-lg bg-background p-3">
          <div className="flex w-max flex-col gap-1">
            {Array.from({ length: rows }, (_, stripe) => (
              <div key={stripe} className="flex gap-1">
                {Array.from({ length: calc.active }, (_, drive) => {
                  const role = cellRole(
                    saved.level,
                    drive,
                    stripe,
                    calc.active,
                    calc.groups,
                    calc.mirrorWidth,
                  );
                  const letter = roleLetter(role);
                  return (
                    <span
                      key={drive}
                      data-role={role}
                      title={`Drive ${drive + 1}, ${roleName(role)}`}
                      className="cell flex h-7 w-7 items-center justify-center rounded-sm font-mono text-xs"
                    >
                      {letter}
                    </span>
                  );
                })}
              </div>
            ))}
            {saved.spares > 0 ? (
              <div className="mt-2 flex gap-1">
                {Array.from({ length: saved.spares }, (_, index) => (
                  <span
                    key={index}
                    data-role="spare"
                    title="Hot spare"
                    className="cell flex h-7 w-7 items-center justify-center rounded-sm font-mono text-xs"
                  >
                    S
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Too many drives to draw one by one. The mix is in the bar above.</p>
      )}
      <p className="mt-3 text-xs text-subtle">
        D data · P parity · Q second parity · R third parity · M mirror
        {saved.spares > 0 ? " · S hot spare" : ""}
      </p>
    </section>
  );
}

function PerformanceCard({
  saved,
  calc,
}: {
  saved: Saved;
  calc: Extract<Calculation, { ok: true }>;
}) {
  const zfs = isZfs(saved.level);
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-sm font-medium text-foreground">Theoretical performance</h2>
      <p className="mt-1 text-sm text-muted">
        {formatIops(saved.iops)} random IOPS and {formatRate(saved.seqMBps)} sequential per drive. No controller limit.
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        <Stat label="Random read" value={`${formatIops(calc.readIops)} IOPS`} />
        <Stat label="Random write" value={`${formatIops(calc.writeIops)} IOPS`} />
        <Stat label="Sequential read" value={formatRate(calc.seqReadMBps)} />
        <Stat label="Sequential write" value={formatRate(calc.seqWriteMBps)} />
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-subtle">
        {zfs
          ? "A RAID-Z vdev gives about one drive's random IOPS, because every block is spread across all of its drives. Writes are always full-stripe, so there is no read-modify-write penalty. For more random IOPS, a pool stripes several vdevs."
          : `Random writes divide by the penalty, so each host write becomes ${calc.writePenalty} disk operation${calc.writePenalty === 1 ? "" : "s"}. Sequential writes assume a full stripe, with no read-modify-write.`}
        {saved.level === "jbod"
          ? " JBOD numbers are aggregate. One sequential stream stays on a single disk."
          : ""}
      </p>
    </section>
  );
}

function RiskCard({ saved, calc }: { saved: Saved; calc: Extract<Calculation, { ok: true }> }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-sm font-medium text-foreground">Rebuild risk</h2>
      {calc.canRebuild ? (
        <dl className="mt-4 flex flex-col gap-4">
          <div>
            <dt className="text-xs text-subtle">Time for one drive</dt>
            <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
              {formatDuration(calc.rebuildSeconds)} at {formatNumber(calc.rebuildRateMBps)} MB/s
            </dd>
            {saved.rebuildSpeedPct < 100 ? (
              <dd className="mt-1 text-sm text-muted">
                Normal work on the array leaves the rebuild {formatNumber(saved.rebuildSpeedPct)}% of its{" "}
                {formatNumber(saved.rebuildMBps)} MB/s.
              </dd>
            ) : null}
            <dd className="mt-1 text-sm text-muted">
              Reads {formatBytes(calc.rebuildReadBytes, familyOf(saved.driveUnit))} from{" "}
              {calc.rebuildReadDrives === 1 ? "1 drive" : `${calc.rebuildReadDrives} drives`}.
              {saved.level === "raid50" || saved.level === "raid60"
                ? " Only the failed group is read."
                : saved.level === "raid01"
                  ? " The whole failed stripe is re-copied, in parallel."
                  : ""}
              {calc.resilverFraction != null
                ? ` A resilver copies only stored data: ${formatNumber(calc.resilverFraction * 100)}% of each drive at this pool fill.`
                : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-subtle">Time running degraded</dt>
            <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
              {formatDuration(calc.degradedSeconds)}
            </dd>
            <dd className="mt-1 text-sm text-muted">
              {calc.waitSeconds > 0
                ? `${formatDuration(calc.waitSeconds)} waiting for a replacement drive, then the rebuild. A hot spare would start it at once.`
                : saved.spares > 0
                  ? "A hot spare starts the rebuild at once, so the array is only degraded while it rebuilds."
                  : "The replacement is assumed to be in at once, so the array is only degraded while it rebuilds."}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-subtle">Unrecoverable read, 1 in 10^{saved.ureExponent} bits</dt>
            <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
              {formatChance(calc.ureProbability)}
              <span className="ml-2 font-sans text-muted">
                {calc.ureFatal
                  ? "Can lose data"
                  : calc.parityDrives > 0
                    ? "Repaired by extra parity"
                    : "Read from another surviving copy"}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-subtle">Data lost to more failures while degraded</dt>
            <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
              {formatChance(calc.dataLossProbability)}
            </dd>
            <dd className="mt-1 text-sm text-muted">{calc.dataLossDetail}</dd>
          </div>
          {calc.redundancyLossProbability != null ? (
            <div>
              <dt className="text-xs text-subtle">Redundancy used up while degraded</dt>
              <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
                {formatChance(calc.redundancyLossProbability)}
              </dd>
              <dd className="mt-1 text-sm text-muted">{calc.redundancyLossDetail}</dd>
            </div>
          ) : null}
          {calc.failureThenReadErrorProbability !== null ? (
            <div>
              <dt className="text-xs text-subtle">Another failure, then a read error</dt>
              <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
                {formatChance(calc.failureThenReadErrorProbability)}
              </dd>
              <dd className="mt-1 text-sm text-muted">
                If the redundancy is used up, a read error in the rest of the rebuild has nothing left to repair it, so
                it loses data.
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="text-xs text-subtle">Data loss from drive failures, per year</dt>
            <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
              {formatChance(calc.annualDataLossProbability)}
            </dd>
            <dd className="mt-1 text-sm text-muted">
              About {formatNumber(calc.active * (saved.afrPct / 100))} drive failures a year at this failure rate, each
              with the chance above of turning into data loss. Read errors are not included.
            </dd>
          </div>
          <div>
            <dt className="text-xs text-subtle">Including read errors, per year (worst case)</dt>
            <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">
              {formatChance(calc.annualDataLossWithReadErrorsProbability)}
            </dd>
            <dd className="mt-1 text-sm text-muted">
              Adds read errors during each rebuild at the drive&apos;s worst-case spec. Real drives usually do much
              better, so treat this as an upper bound.
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-3 text-sm text-muted">Nothing to rebuild. A failed drive takes its data with it.</p>
      )}
      {calc.caution ? (
        <div className="mt-4 flex gap-3 rounded-lg border border-line bg-background p-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
          <p className="text-sm text-muted">{calc.caution}</p>
        </div>
      ) : null}
      {calc.canRebuild ? (
        <p className="mt-4 text-xs leading-relaxed text-subtle">
          These odds treat drives as failing independently. Drives from the same batch, under rebuild stress, fail
          together more often, so real risk is higher. The read-error rate is the drive&apos;s worst-case spec, and real
          drives usually do much better.
        </p>
      ) : null}
    </section>
  );
}

function CompareCard({
  rows,
  unit,
  selected,
  onPick,
}: {
  rows: ReturnType<typeof compare>;
  unit: Unit;
  selected: RaidLevel;
  onPick: (level: RaidLevel, groups: number, mirrorWidth: MirrorWidth) => void;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-sm font-medium text-foreground">Same drives, other layouts</h2>
      <p className="mt-1 text-sm text-muted">Usable space if you only change the RAID level.</p>
      <div className={`mt-4 grid ${COMPARE_COLUMNS} gap-2 px-3 text-xs text-subtle`}>
        <span>Level</span>
        <span className="text-right">Usable</span>
        <span className="text-right">Survives</span>
        <span className="hidden text-right sm:block">Of raw</span>
        <span className="text-right">Loss / yr</span>
      </div>
      <div className="mt-1 flex flex-col gap-1">
        {rows.map((row) => {
          const current = row.level === selected;
          const ok = row.calc.ok;
          return (
            <button
              key={row.level}
              type="button"
              disabled={!ok}
              aria-current={current ? "true" : undefined}
              onClick={() => onPick(row.level, row.groups, row.mirrorWidth)}
              className={
                `motion grid min-h-11 ${COMPARE_COLUMNS} items-center gap-2 rounded-md border px-3 py-2 text-left disabled:cursor-not-allowed ` +
                (current
                  ? "border-line-strong bg-elevated"
                  : "border-transparent hover:border-line hover:bg-background")
              }
            >
              <span className="min-w-0">
                <span className="block truncate text-sm text-foreground">{LEVELS[row.level].name}</span>
                <span className="block truncate text-xs text-subtle">
                  {ok ? row.calc.arrangement : row.calc.reason}
                </span>
              </span>
              <span className="text-right font-mono text-sm text-foreground tabular-nums">
                {ok ? formatBytes(row.calc.usableBytes, familyOf(unit)) : "—"}
              </span>
              <span className="text-right text-sm text-muted">
                {ok ? survivesLabel(row.calc.guaranteedFaults, row.calc.bestCaseFaults) : "—"}
              </span>
              <span className="hidden text-right font-mono text-sm text-muted tabular-nums sm:block">
                {ok ? formatPercent(row.calc.efficiencyOfRaw) : "—"}
              </span>
              <span className="text-right font-mono text-sm text-muted tabular-nums">
                {ok ? formatChanceShort(row.calc.annualDataLossProbability) : "—"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-subtle">
        Loss / yr is the chance of losing data to drive failures in a year, with your failure rate, spares and
        replacement time. It leaves out read errors during a rebuild; the rebuild risk card shows the figure with them.
      </p>
    </section>
  );
}

function PresetPicker({
  label,
  options,
  value,
  onPick,
  note,
}: {
  label: string;
  options: { value: number; label: string }[];
  value: number;
  onPick: (value: number) => void;
  note?: string;
}) {
  return (
    <div>
      <p className="text-xs text-subtle">{label}</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onPick(option.value)}
              className={
                "motion h-11 rounded-md border font-mono text-sm " +
                (selected
                  ? "border-line-strong bg-elevated text-foreground"
                  : "border-line bg-background text-muted")
              }
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {note ? <p className="mt-2 text-xs text-subtle">{note}</p> : null}
    </div>
  );
}

/** Like PresetPicker, but wraps for any number of options. */
function ChoiceRow({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: number; label: string }[];
  value: number;
  onPick: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-xs text-subtle">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onPick(option.value)}
              className={
                "motion h-11 min-w-16 rounded-md border px-3 font-mono text-sm " +
                (selected
                  ? "border-line-strong bg-elevated text-foreground"
                  : "border-line bg-background text-muted hover:border-line-strong")
              }
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * A text box that holds its own text while typed in, and passes it on after a
 * short pause, on Enter, or when it loses focus.
 */
function DraftInput({
  value,
  allow,
  onCommit,
  ...rest
}: {
  value: string;
  allow: (text: string) => boolean;
  onCommit: (text: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [text, setText] = useState(value);
  const focused = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function commit(next: string) {
    window.clearTimeout(timer.current);
    onCommit(next);
  }

  return (
    <input
      {...rest}
      autoComplete="off"
      value={text}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        commit(text);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit(text);
      }}
      onChange={(event) => {
        const next = event.target.value;
        if (!allow(next)) return;
        setText(next);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => onCommit(next), TYPING_SETTLE_MS);
      }}
    />
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-background px-3 py-2">
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className="mt-1 font-mono text-sm text-foreground tabular-nums">{value}</dd>
    </div>
  );
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const focused = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (focused.current) return;
    setText(String(value));
  }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function send(next: number) {
    window.clearTimeout(timer.current);
    if (next !== value) onChange(next);
  }

  function commit(raw: string) {
    const n = Number(raw);
    const next = raw !== "" && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
    send(next);
    setText(String(next));
  }

  function nudge(delta: number) {
    const parsed = Number(text);
    const base = text !== "" && Number.isFinite(parsed) ? parsed : value;
    const next = Math.min(max, Math.max(min, Math.round(base + delta)));
    send(next);
    setText(String(next));
  }

  return (
    <div>
      <div className="flex h-5 items-center justify-between gap-2">
        <label className="text-xs text-subtle" htmlFor={id}>
          {label}
        </label>
        {hint ? <span className="shrink-0 text-xs text-subtle">{hint}</span> : null}
      </div>
      <div className="mt-2 flex h-11 items-center overflow-hidden rounded-md border border-line bg-background text-sm leading-5">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min && (text === "" || Number(text) <= min)}
          onClick={() => nudge(-1)}
          className="motion flex h-full w-11 shrink-0 items-center justify-center text-muted disabled:opacity-40 hover:text-foreground"
        >
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
            commit(text);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(text);
          }}
          onChange={(event) => {
            const next = event.target.value;
            if (!/^\d{0,3}$/.test(next)) return;
            setText(next);
            window.clearTimeout(timer.current);
            const n = Number(next);
            // Wait for a pause so "12" doesn't briefly calculate a 1-drive array.
            if (next !== "" && n >= min && n <= max) {
              timer.current = window.setTimeout(() => onChange(n), TYPING_SETTLE_MS);
            }
          }}
          className="h-full w-full bg-transparent p-0 text-center font-mono text-sm leading-5 text-foreground outline-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max && (text === "" || Number(text) >= max)}
          onClick={() => nudge(1)}
          className="motion flex h-full w-11 shrink-0 items-center justify-center text-muted disabled:opacity-40 hover:text-foreground"
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function NumberEdit({
  id,
  label,
  value,
  min,
  max,
  decimals,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  decimals?: boolean;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  return (
    <div>
      <label htmlFor={id} className="text-xs text-subtle">
        {label}
      </label>
      <input
        id={id}
        inputMode={decimals ? "decimal" : "numeric"}
        autoComplete="off"
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          const ok = decimals ? /^\d{0,3}(\.\d{0,2})?$/.test(next) : /^\d{0,7}$/.test(next);
          if (!ok) return;
          setText(next);
          if (next === "" || next === ".") return;
          const n = Number(next);
          if (n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          const n = Number(text);
          const next = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
          onChange(next);
          setText(String(next));
        }}
        className="mt-2 h-11 w-full rounded-md border border-line bg-background px-3 font-mono text-sm text-foreground"
      />
    </div>
  );
}

function roleLetter(role: ReturnType<typeof cellRole>): string {
  if (role === "parity") return "P";
  if (role === "parity2") return "Q";
  if (role === "parity3") return "R";
  if (role === "mirror") return "M";
  if (role === "spare") return "S";
  return "D";
}

function roleName(role: ReturnType<typeof cellRole>): string {
  if (role === "parity") return "parity";
  if (role === "parity2") return "second parity";
  if (role === "parity3") return "third parity";
  if (role === "mirror") return "mirror";
  if (role === "spare") return "hot spare";
  return "data";
}
