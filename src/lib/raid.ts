export const LEVEL_ORDER = [
  "raid0",
  "raid1",
  "raid5",
  "raid6",
  "raid10",
  "raid50",
  "raid60",
  "raid01",
  "raidz1",
  "raidz2",
  "raidz3",
  "jbod",
] as const;

export type RaidLevel = (typeof LEVEL_ORDER)[number];

export type Unit = "GB" | "TB" | "PB" | "GiB" | "TiB" | "PiB";

export const UNITS: Unit[] = ["GB", "TB", "PB", "GiB", "TiB", "PiB"];

export const UNIT_BYTES: Record<Unit, number> = {
  GB: 1_000_000_000,
  TB: 1_000_000_000_000,
  PB: 1_000_000_000_000_000,
  GiB: 1024 ** 3,
  TiB: 1024 ** 4,
  PiB: 1024 ** 5,
};

export type MirrorWidth = 2 | 3;

export type Inputs = {
  level: RaidLevel;
  driveCount: number;
  driveSize: number;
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
  /**
   * Hours from a failure until a replacement drive is in and rebuilding.
   * Ignored when there is a hot spare, which starts rebuilding at once.
   */
  replaceHours: number;
  /** How full the pool is. Only ZFS uses it: a resilver copies stored data only. */
  fillPct: number;
  /**
   * Share of the rebuild speed left over by normal work on the array:
   * 100 when idle, lower when the array is busy serving I/O.
   */
  rebuildSpeedPct: number;
};

export type Profile = {
  id: string;
  label: string;
  detail: string;
  iops: number;
  seqMBps: number;
  rebuildMBps: number;
  ureExponent: number;
  afrPct: number;
};

export const PROFILES: Profile[] = [
  {
    id: "hdd72",
    label: "7.2K HDD",
    detail: "NL-SAS / SATA",
    iops: 80,
    seqMBps: 180,
    rebuildMBps: 120,
    ureExponent: 15,
    afrPct: 0.8,
  },
  {
    id: "hdd10",
    label: "10K HDD",
    detail: "SAS",
    iops: 140,
    seqMBps: 200,
    rebuildMBps: 150,
    ureExponent: 16,
    afrPct: 0.6,
  },
  {
    id: "ssd",
    label: "SATA SSD",
    detail: "Mixed use",
    iops: 20_000,
    seqMBps: 530,
    rebuildMBps: 400,
    ureExponent: 17,
    afrPct: 0.2,
  },
  {
    id: "nvme",
    label: "NVMe",
    detail: "Enterprise",
    iops: 200_000,
    seqMBps: 3_000,
    rebuildMBps: 2_000,
    ureExponent: 17,
    afrPct: 0.15,
  },
];

type LevelMeta = {
  name: string;
  blurb: string;
};

export const LEVELS: Record<RaidLevel, LevelMeta> = {
  raid0: { name: "RAID 0", blurb: "Stripe. Any failure loses the set" },
  raid1: { name: "RAID 1", blurb: "Mirror. Every drive is a full copy" },
  raid5: { name: "RAID 5", blurb: "Single parity. Survives one failure" },
  raid6: { name: "RAID 6", blurb: "Dual parity. Survives two failures" },
  raid10: { name: "RAID 10", blurb: "Striped mirrors. Fast rebuild" },
  raid50: { name: "RAID 50", blurb: "Striped RAID 5 groups" },
  raid60: { name: "RAID 60", blurb: "Striped RAID 6 groups" },
  raid01: { name: "RAID 01", blurb: "Mirrored stripes. Harsher than RAID 10" },
  raidz1: { name: "RAID-Z1", blurb: "ZFS single parity" },
  raidz2: { name: "RAID-Z2", blurb: "ZFS dual parity" },
  raidz3: { name: "RAID-Z3", blurb: "ZFS triple parity" },
  jbod: { name: "JBOD", blurb: "Concatenated. No redundancy" },
};

export type CellRole = "data" | "parity" | "parity2" | "parity3" | "mirror" | "spare";

export type Calculation =
  | { ok: false; active: number; reason: string }
  | {
      ok: true;
      active: number;
      groups: number;
      groupSize: number;
      mirrorWidth: MirrorWidth;
      dataDrives: number;
      parityDrives: number;
      mirrorDrives: number;
      guaranteedFaults: number;
      bestCaseFaults: number;
      writePenalty: number;
      arrangement: string;
      faultSummary: string;
      driveBytes: number;
      rawBytes: number;
      usableBeforeReserve: number;
      reserveBytes: number;
      usableBytes: number;
      protectionBytes: number;
      spareBytes: number;
      efficiencyOfActive: number;
      efficiencyOfRaw: number;
      readIops: number;
      writeIops: number;
      seqReadMBps: number;
      seqWriteMBps: number;
      canRebuild: boolean;
      rebuildSeconds: number;
      rebuildReadBytes: number;
      rebuildReadDrives: number;
      ureProbability: number;
      ureFatal: boolean;
      /** Rebuild speed after the array's own load takes its share. */
      rebuildRateMBps: number;
      /**
       * Chance of losing data to drive failures within a year: every drive
       * failure is a chance for further failures while degraded. Read errors
       * are not counted here; see ureProbability.
       */
      annualDataLossProbability: number;
      /** Waiting for a replacement drive before the rebuild can start. Zero with a hot spare. */
      waitSeconds: number;
      /** How long the array runs degraded: the wait plus the rebuild. */
      degradedSeconds: number;
      /** Share of each drive a ZFS resilver copies; null for other levels, which copy it all. */
      resilverFraction: number | null;
      /** Chance enough further drives fail while the array is degraded to lose data. */
      dataLossProbability: number;
      dataLossDetail: string;
      /**
       * Chance further failures while degraded use up the remaining
       * redundancy without losing data. Null where the next failure is
       * already fatal.
       */
      redundancyLossProbability: number | null;
      redundancyLossDetail: string | null;
      /**
       * Chance one drive too many fails while degraded and then a read error
       * in the rest of the rebuild loses data. Null where a single read
       * error already loses data (see ureProbability), or nothing rebuilds.
       */
      failureThenReadErrorProbability: number | null;
      /**
       * Like annualDataLossProbability, but also counting read errors during
       * rebuilds at the drive's worst-case read-error spec.
       */
      annualDataLossWithReadErrorsProbability: number;
      caution: string | null;
      zfsFillBytes: number | null;
      /** RAID-Z allocation padding for 128 KiB records on 4K sectors; null for other levels. */
      zfsPaddingBytes: number | null;
      /** Space ZFS holds back so a full pool can still be managed ("slop"); null for other levels. */
      zfsSlopBytes: number | null;
    };

const YEAR_SECONDS = 365.25 * 24 * 3600;

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;

/**
 * Share of a RAID-Z vdev's raw space that holds data, as ZFS itself reports
 * it: OpenZFS sizes a vdev by how a 128 KiB block lays out on it. On 4K
 * sectors (ashift 12) that block is 32 data sectors; each row of the vdev
 * adds `parity` sectors, and the allocation is rounded up to a multiple of
 * parity + 1. The integer steps mirror vdev_raidz_asize and the deflate ratio.
 */
export function raidzDataFraction(width: number, parity: number): number {
  const dataSectors = 32;
  const perRow = width - parity;
  if (perRow <= 0) return 0;
  let sectors = dataSectors + parity * Math.ceil(dataSectors / perRow);
  sectors = Math.ceil(sectors / (parity + 1)) * (parity + 1);
  // Deflate ratio in 512-byte units, truncated as ZFS does.
  const ratio = Math.floor(131072 / (sectors * 8));
  return ratio / 512;
}

/** OpenZFS 2.1+ slop: 1/32 of the pool, at most 128 GiB, at least 128 MiB (or half a tiny pool). */
export function zfsSlop(poolBytes: number): number {
  const slop = Math.min(poolBytes / 32, 128 * GIB);
  return Math.max(slop, Math.min(poolBytes / 2, 128 * MIB));
}

export function isLevel(value: unknown): value is RaidLevel {
  return typeof value === "string" && (LEVEL_ORDER as readonly string[]).includes(value);
}

export function isUnit(value: unknown): value is Unit {
  return typeof value === "string" && (UNITS as readonly string[]).includes(value);
}

export function mirrorOptions(active: number): MirrorWidth[] {
  const out: MirrorWidth[] = [];
  if (active >= 4 && active % 2 === 0) out.push(2);
  if (active >= 6 && active % 3 === 0) out.push(3);
  return out;
}

export function groupOptions(level: "raid50" | "raid60", active: number): number[] {
  const minSize = level === "raid50" ? 3 : 4;
  const out: number[] = [];
  const maxGroups = Math.floor(active / minSize);
  for (let groups = 2; groups <= maxGroups; groups += 1) {
    if (active % groups === 0) out.push(groups);
  }
  return out;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function clampInt(n: number, min: number, max: number): number {
  return Math.round(clamp(n, min, max));
}

export function coerce(input: Inputs): Inputs {
  const driveCount = clampInt(input.driveCount, 1, 240);
  const spares = clampInt(input.spares, 0, Math.max(0, driveCount - 1));
  const active = driveCount - spares;
  let mirrorWidth: MirrorWidth = input.mirrorWidth === 3 ? 3 : 2;
  let groups = clampInt(input.groups, 2, 80);
  if (input.level === "raid10") {
    const options = mirrorOptions(active);
    if (options.length > 0 && !options.includes(mirrorWidth)) mirrorWidth = options[0];
  }
  if (input.level === "raid50" || input.level === "raid60") {
    const options = groupOptions(input.level, active);
    if (options.length > 0 && !options.includes(groups)) groups = options[0];
  }
  return {
    ...input,
    driveCount,
    spares,
    groups,
    mirrorWidth,
    reservePct: clamp(input.reservePct, 0, 90),
    iops: clamp(input.iops, 0, 5_000_000),
    seqMBps: clamp(input.seqMBps, 1, 100_000),
    rebuildMBps: clamp(input.rebuildMBps, 1, 100_000),
    ureExponent: clampInt(input.ureExponent, 12, 20),
    afrPct: clamp(input.afrPct, 0, 20),
    replaceHours: clamp(input.replaceHours, 0, 2000),
    fillPct: clamp(input.fillPct, 1, 100),
    rebuildSpeedPct: clamp(input.rebuildSpeedPct, 10, 100),
    driveSize: Number.isFinite(input.driveSize) ? Math.max(0, input.driveSize) : 0,
  };
}

type Shape = {
  groups: number;
  groupSize: number;
  mirrorWidth: MirrorWidth;
  dataDrives: number;
  parityDrives: number;
  mirrorDrives: number;
  guaranteedFaults: number;
  bestCaseFaults: number;
  writePenalty: number;
  arrangement: string;
  faultSummary: string;
  canRebuild: boolean;
  ureFatal: boolean;
  rebuildReadDrives: number;
};

function shapeOf(input: Inputs, active: number): { ok: false; reason: string } | { ok: true; shape: Shape } {
  const { level } = input;
  const fail = (reason: string) => ({ ok: false as const, reason });

  if (level === "jbod") {
    if (active < 1) return fail("Add at least one active drive.");
    return {
      ok: true,
      shape: base({
        active,
        dataDrives: active,
        writePenalty: 1,
        guaranteedFaults: 0,
        bestCaseFaults: 0,
        arrangement: active === 1 ? "Single disk" : `Concatenated across ${active} drives`,
        faultSummary: "No redundancy. A failed drive takes the data on that drive with it.",
        canRebuild: false,
        ureFatal: false,
        rebuildReadDrives: 0,
      }),
    };
  }

  if (level === "raid0") {
    if (active < 2) return fail("RAID 0 needs at least 2 active drives.");
    return {
      ok: true,
      shape: base({
        active,
        dataDrives: active,
        writePenalty: 1,
        guaranteedFaults: 0,
        bestCaseFaults: 0,
        arrangement: `Striped across ${active} drives`,
        faultSummary: "No redundancy. Any single failure destroys the array.",
        canRebuild: false,
        ureFatal: false,
        rebuildReadDrives: 0,
      }),
    };
  }

  if (level === "raid1") {
    if (active < 2) return fail("RAID 1 needs at least 2 active drives.");
    const extra = active - 1;
    return {
      ok: true,
      shape: base({
        active,
        dataDrives: 1,
        mirrorDrives: extra,
        writePenalty: active,
        guaranteedFaults: extra,
        bestCaseFaults: extra,
        arrangement: active === 2 ? "Two-way mirror" : `${active}-way mirror`,
        faultSummary:
          extra === 1
            ? "Survives 1 drive failure. The second failure loses the pair."
            : `Survives ${extra} drive failures. Every drive holds a full copy.`,
        canRebuild: true,
        // With 3+ copies, a block that fails to read during the rebuild can be
        // read from another surviving copy instead.
        ureFatal: extra === 1,
        rebuildReadDrives: 1,
      }),
    };
  }

  if (level === "raid5" || level === "raidz1") {
    if (active < 3) {
      return fail(`${LEVELS[level].name} needs at least 3 active drives. You have ${active}.`);
    }
    const zfs = level === "raidz1";
    return {
      ok: true,
      shape: base({
        active,
        dataDrives: active - 1,
        parityDrives: 1,
        // RAID-Z writes are always full-stripe (copy-on-write), so there is no
        // read-modify-write cycle.
        writePenalty: zfs ? 1 : 4,
        guaranteedFaults: 1,
        bestCaseFaults: 1,
        arrangement: zfs
          ? `RAID-Z1 vdev, ${active} drives`
          : `Single parity across ${active} drives`,
        faultSummary: "Survives 1 drive failure. A second failure, or a read error during rebuild, loses data.",
        canRebuild: true,
        ureFatal: true,
        rebuildReadDrives: active - 1,
      }),
    };
  }

  if (level === "raid6" || level === "raidz2") {
    if (active < 4) {
      return fail(`${LEVELS[level].name} needs at least 4 active drives. You have ${active}.`);
    }
    const zfs = level === "raidz2";
    return {
      ok: true,
      shape: base({
        active,
        dataDrives: active - 2,
        parityDrives: 2,
        writePenalty: zfs ? 1 : 6,
        guaranteedFaults: 2,
        bestCaseFaults: 2,
        arrangement: zfs
          ? `RAID-Z2 vdev, ${active} drives`
          : `Dual parity across ${active} drives`,
        faultSummary:
          "Survives 2 drive failures. One read error during a single-drive rebuild is repaired by the remaining parity.",
        canRebuild: true,
        ureFatal: false,
        rebuildReadDrives: active - 1,
      }),
    };
  }

  if (level === "raidz3") {
    if (active < 5) return fail(`RAID-Z3 needs at least 5 active drives. You have ${active}.`);
    return {
      ok: true,
      shape: base({
        active,
        dataDrives: active - 3,
        parityDrives: 3,
        writePenalty: 1,
        guaranteedFaults: 3,
        bestCaseFaults: 3,
        arrangement: `RAID-Z3 vdev, ${active} drives`,
        faultSummary: "Survives 3 drive failures. A single read error during rebuild is repaired.",
        canRebuild: true,
        ureFatal: false,
        rebuildReadDrives: active - 1,
      }),
    };
  }

  if (level === "raid10") {
    const options = mirrorOptions(active);
    if (options.length === 0) {
      return fail(
        `RAID 10 needs an even active count for 2-way mirrors, or a multiple of 3 (at least 6) for 3-way. You have ${active}.`,
      );
    }
    const width: MirrorWidth = options.includes(input.mirrorWidth) ? input.mirrorWidth : options[0];
    const groups = active / width;
    const guaranteed = width - 1;
    const best = groups * (width - 1);
    return {
      ok: true,
      shape: base({
        active,
        groups,
        groupSize: width,
        mirrorWidth: width,
        dataDrives: groups,
        mirrorDrives: active - groups,
        writePenalty: width,
        guaranteedFaults: guaranteed,
        bestCaseFaults: best,
        arrangement: `${groups} × ${width}-way mirrors, striped`,
        faultSummary:
          best > guaranteed
            ? `Survives ${guaranteed} failure${guaranteed === 1 ? "" : "s"} for certain, and up to ${best} if no mirror group is lost entirely.`
            : `Survives ${guaranteed} drive failure${guaranteed === 1 ? "" : "s"}.`,
        canRebuild: true,
        // A 3-way group still has a second copy to read from after one failure.
        ureFatal: width === 2,
        rebuildReadDrives: 1,
      }),
    };
  }

  if (level === "raid01") {
    if (active < 4 || active % 2 !== 0) {
      return fail(`RAID 01 needs an even number of active drives, at least 4. You have ${active}.`);
    }
    const leg = active / 2;
    return {
      ok: true,
      shape: base({
        active,
        groups: 2,
        groupSize: leg,
        dataDrives: leg,
        mirrorDrives: leg,
        writePenalty: 2,
        guaranteedFaults: 1,
        bestCaseFaults: leg,
        arrangement: `Two stripes of ${leg}, mirrored`,
        faultSummary: `Survives 1 failure for certain. A second failure is fatal if it lands in the surviving stripe. Up to ${leg} failures can be tolerated if they all land in one stripe.`,
        canRebuild: true,
        ureFatal: true,
        // One failure takes its whole stripe offline, so the rebuild re-copies
        // every drive of the surviving stripe, not just one drive's worth.
        rebuildReadDrives: leg,
      }),
    };
  }

  if (level === "raid50" || level === "raid60") {
    const dual = level === "raid60";
    const options = groupOptions(level, active);
    if (options.length === 0) {
      const minSize = dual ? 4 : 3;
      return fail(
        `${LEVELS[level].name} needs at least two equal groups of ${minSize} or more drives. ${active} active drives do not divide that way.`,
      );
    }
    const groups = options.includes(input.groups) ? input.groups : options[0];
    const groupSize = active / groups;
    const parityPer = dual ? 2 : 1;
    const parityDrives = groups * parityPer;
    const dataDrives = active - parityDrives;
    const guaranteed = dual ? 2 : 1;
    const best = dual ? groups * 2 : groups;
    return {
      ok: true,
      shape: base({
        active,
        groups,
        groupSize,
        dataDrives,
        parityDrives,
        writePenalty: dual ? 6 : 4,
        guaranteedFaults: guaranteed,
        bestCaseFaults: best,
        arrangement: `${groups} × ${dual ? "RAID 6" : "RAID 5"} groups of ${groupSize}`,
        faultSummary: dual
          ? `Survives 2 failures anywhere. Each RAID 6 group can lose 2 drives, so the best case is ${best}.`
          : `Survives 1 failure for certain. A second failure in the same RAID 5 group loses the array. Best case is ${best}, one per group.`,
        canRebuild: true,
        ureFatal: !dual,
        rebuildReadDrives: groupSize - 1,
      }),
    };
  }

  return fail("Unknown RAID level.");
}

function base(partial: {
  active: number;
  dataDrives: number;
  writePenalty: number;
  guaranteedFaults: number;
  bestCaseFaults: number;
  arrangement: string;
  faultSummary: string;
  canRebuild: boolean;
  ureFatal: boolean;
  rebuildReadDrives: number;
  groups?: number;
  groupSize?: number;
  mirrorWidth?: MirrorWidth;
  parityDrives?: number;
  mirrorDrives?: number;
}): Shape {
  return {
    groups: partial.groups ?? 1,
    groupSize: partial.groupSize ?? partial.active,
    mirrorWidth: partial.mirrorWidth ?? 2,
    dataDrives: partial.dataDrives,
    parityDrives: partial.parityDrives ?? 0,
    mirrorDrives: partial.mirrorDrives ?? 0,
    guaranteedFaults: partial.guaranteedFaults,
    bestCaseFaults: partial.bestCaseFaults,
    writePenalty: partial.writePenalty,
    arrangement: partial.arrangement,
    faultSummary: partial.faultSummary,
    canRebuild: partial.canRebuild,
    ureFatal: partial.ureFatal,
    rebuildReadDrives: partial.rebuildReadDrives,
  };
}

/**
 * Chance that at least `k` of `n` independent drives fail, each with
 * probability `p`. Sums the upper tail directly, so tiny results don't
 * vanish into floating-point cancellation.
 */
export function atLeastFailures(n: number, k: number, p: number): number {
  if (k <= 0) return 1;
  if (k > n || !(p > 0)) return 0;
  if (p >= 1) return 1;
  let coefficient = 1; // C(n, i), built up as i increases
  let sum = 0;
  for (let i = 0; i <= n; i += 1) {
    if (i > 0) coefficient = (coefficient * (n - i + 1)) / i;
    if (i >= k) sum += coefficient * p ** i * (1 - p) ** (n - i);
  }
  return Math.min(1, sum);
}

type RebuildExposure = {
  /** Drives whose failure while degraded counts against this array. */
  exposed: number;
  /** How many of those can still fail without losing data. */
  tolerance: number;
  dataLossDetail: string;
  /** Where the exposed drives are, for the redundancy wording. */
  scope: string;
};

function rebuildExposure(level: RaidLevel, shape: Shape, active: number): RebuildExposure | null {
  const { groupSize, mirrorWidth } = shape;
  switch (level) {
    case "raid1": {
      const left = active - 1;
      return {
        exposed: left,
        tolerance: left - 1,
        dataLossDetail:
          left === 1
            ? "The remaining mirror is the only copy. If it fails before the array is restored, the pair is gone."
            : `Data loss needs ${left === 2 ? "both remaining mirrors" : `all ${left} remaining mirrors`} to fail while the array is degraded.`,
        scope: "",
      };
    }
    case "raid10":
      return {
        exposed: mirrorWidth - 1,
        tolerance: mirrorWidth - 2,
        dataLossDetail:
          mirrorWidth === 2
            ? "Only the mirror partner matters. A failure in any other group does not take the array down."
            : "Both other members of the degraded mirror group would have to fail while the array is degraded.",
        scope: " in the degraded mirror group",
      };
    case "raid01": {
      const leg = active / 2;
      return {
        exposed: leg,
        tolerance: 0,
        dataLossDetail: `Any of the ${leg} drives in the surviving stripe, failing while the array is degraded, loses the array.`,
        scope: "",
      };
    }
    case "raid5":
    case "raidz1":
      return {
        exposed: active - 1,
        tolerance: 0,
        dataLossDetail: `Any of the other ${active - 1} drives failing while the array is degraded loses the array.`,
        scope: "",
      };
    case "raid50":
      return {
        exposed: groupSize - 1,
        tolerance: 0,
        dataLossDetail: `Any of the other ${groupSize - 1} drives in the degraded RAID 5 group, failing before it is restored, loses the array.`,
        scope: "",
      };
    case "raid6":
    case "raidz2":
      return {
        exposed: active - 1,
        tolerance: 1,
        dataLossDetail: `Data loss needs 2 of the other ${active - 1} drives to fail while the array is degraded.`,
        scope: "",
      };
    case "raid60":
      return {
        exposed: groupSize - 1,
        tolerance: 1,
        dataLossDetail: `Data loss needs 2 of the other ${groupSize - 1} drives in the degraded RAID 6 group to fail while the array is degraded.`,
        scope: " in the degraded group",
      };
    case "raidz3":
      return {
        exposed: active - 1,
        tolerance: 2,
        dataLossDetail: `Data loss needs 3 of the other ${active - 1} drives to fail while the array is degraded.`,
        scope: "",
      };
    default:
      return null;
  }
}

type RebuildFailureRisk = {
  dataLossProbability: number;
  dataLossDetail: string;
  /** Null where one more failure already loses data, so the two would be the same figure. */
  redundancyLossProbability: number | null;
  redundancyLossDetail: string | null;
};

function rebuildFailureRisk(
  level: RaidLevel,
  shape: Shape,
  active: number,
  pEach: number,
): RebuildFailureRisk {
  const exposure = shape.canRebuild ? rebuildExposure(level, shape, active) : null;
  if (!exposure) {
    return {
      dataLossProbability: 0,
      dataLossDetail: "There is nothing to rebuild.",
      redundancyLossProbability: null,
      redundancyLossDetail: null,
    };
  }
  const { exposed, tolerance, scope } = exposure;
  const hasRedundancyFigure = tolerance >= 1;
  if (!(pEach > 0)) {
    return {
      dataLossProbability: 0,
      dataLossDetail: "No annual failure rate is set, so drive-failure odds while degraded are not estimated.",
      redundancyLossProbability: hasRedundancyFigure ? 0 : null,
      redundancyLossDetail: hasRedundancyFigure ? "Not estimated without an annual failure rate." : null,
    };
  }
  const more = tolerance === 1 ? "another drive fails" : `${tolerance} more drives fail`;
  return {
    dataLossProbability: atLeastFailures(exposed, tolerance + 1, pEach),
    dataLossDetail: exposure.dataLossDetail,
    redundancyLossProbability: hasRedundancyFigure ? atLeastFailures(exposed, tolerance, pEach) : null,
    redundancyLossDetail: hasRedundancyFigure
      ? `Chance ${more}${scope} while the array is degraded. It stays up, but with no redundancy left, so a read error or one more failure would then lose data.`
      : null,
  };
}

function cautionFor(level: RaidLevel, shape: Shape, ure: number, driveBytes: number): string | null {
  if (!shape.canRebuild || ure < 0.05) return null;
  const large = driveBytes >= 2 * UNIT_BYTES.TB;
  if (shape.ureFatal && (level === "raid5" || level === "raid50" || level === "raidz1") && large) {
    return "Single parity has to read every surviving byte to rebuild a drive this size. One unrecoverable read error during that pass can lose the stripe. Dual parity repairs that error.";
  }
  if (shape.ureFatal && (level === "raid1" || level === "raid10" || level === "raid01")) {
    return "Rebuild copies the surviving mirror. A read error on that copy loses the data, because there is no extra parity to repair it.";
  }
  if (!shape.ureFatal && ure >= 0.25) {
    return shape.parityDrives > 0
      ? "A read error is fairly likely on a rebuild this large. The extra parity is what absorbs it, so the volume stays consistent."
      : "A read error is fairly likely on a rebuild this large. The extra mirror copy is what absorbs it, so the data stays intact.";
  }
  return null;
}

export function calculate(raw: Inputs): Calculation {
  const input = coerce(raw);
  const active = input.driveCount - input.spares;
  const shaped = shapeOf(input, active);
  if (!shaped.ok) return { ok: false, active, reason: shaped.reason };
  if (!(input.driveSize > 0)) {
    return { ok: false, active, reason: "Enter a drive capacity greater than zero." };
  }

  const shape = shaped.shape;
  const driveBytes = input.driveSize * UNIT_BYTES[input.driveUnit];
  const rawBytes = input.driveCount * driveBytes;
  const zfs = input.level === "raidz1" || input.level === "raidz2" || input.level === "raidz3";
  const nominalDataBytes = shape.dataDrives * driveBytes;
  // ZFS reports less than "data drives × size": allocation padding, then slop.
  const zfsPoolBytes = zfs ? active * driveBytes * raidzDataFraction(active, shape.parityDrives) : null;
  const zfsPaddingBytes = zfsPoolBytes === null ? null : Math.max(0, nominalDataBytes - zfsPoolBytes);
  const zfsSlopBytes = zfsPoolBytes === null ? null : zfsSlop(zfsPoolBytes);
  const usableBeforeReserve = zfsPoolBytes === null ? nominalDataBytes : zfsPoolBytes - (zfsSlopBytes ?? 0);
  const reserveBytes = usableBeforeReserve * (input.reservePct / 100);
  const usableBytes = usableBeforeReserve - reserveBytes;
  const protectionBytes = (shape.parityDrives + shape.mirrorDrives) * driveBytes;
  const spareBytes = input.spares * driveBytes;
  // Every RAID-Z block is spread across the whole vdev, so each random I/O
  // occupies all of its drives: a vdev gives about one drive's random IOPS.
  const readIops = (zfs ? 1 : active) * input.iops;
  const writeIops = shape.writePenalty > 0 ? readIops / shape.writePenalty : 0;

  const seqReadMBps = sequentialRead(input.level, active, shape.dataDrives, input.seqMBps);
  const seqWriteMBps = sequentialWrite(
    input.level,
    active,
    shape.dataDrives,
    shape.mirrorWidth,
    input.seqMBps,
  );

  // A ZFS resilver copies only stored data; other levels rebuild the whole drive.
  const resilverFraction = zfs ? input.fillPct / 100 : null;
  const rebuiltBytes = driveBytes * (resilverFraction ?? 1);
  const rebuildReadBytes = shape.canRebuild ? shape.rebuildReadDrives * rebuiltBytes : 0;
  // Normal I/O on the array takes its share of the drives during a rebuild.
  const rebuildRateMBps = input.rebuildMBps * (input.rebuildSpeedPct / 100);
  const rebuildSeconds = shape.canRebuild ? rebuiltBytes / (rebuildRateMBps * 1_000_000) : 0;
  const ureProbability = shape.canRebuild
    ? ureChance(rebuildReadBytes * 8, input.ureExponent)
    : 0;
  // A hot spare starts rebuilding at once. Without one, the array waits
  // degraded until someone swaps the drive, and that wait is exposure too.
  const waitSeconds = shape.canRebuild && input.spares === 0 ? input.replaceHours * 3600 : 0;
  const degradedSeconds = waitSeconds + rebuildSeconds;
  const pEach = shape.canRebuild ? (input.afrPct / 100) * (degradedSeconds / YEAR_SECONDS) : 0;
  const risk = rebuildFailureRisk(input.level, shape, active, pEach);
  // Drive failures arrive at about active × AFR a year. Each one loses data
  // with the chance computed above (certainly, with no redundancy at all).
  const failuresPerYear = active * (input.afrPct / 100);
  const lossPerFailure = shape.canRebuild ? risk.dataLossProbability : 1;
  const annualDataLossProbability = 1 - Math.exp(-failuresPerYear * lossPerFailure);

  // Where one read error is survivable, losing exactly the spare redundancy
  // to further failures leaves the rest of the rebuild with none: a read
  // error after that loses data. The failure lands anywhere in the degraded
  // window, so on average the whole rebuild (if it lands in the wait) or
  // half of it (if during the rebuild) is still to read. Parity levels then
  // read one surviving drive fewer per failed drive; a mirror still reads
  // its one remaining copy.
  let failureThenReadErrorProbability: number | null = null;
  if (shape.canRebuild && !shape.ureFatal && risk.redundancyLossProbability !== null && degradedSeconds > 0) {
    const exactlyUsedUp = Math.max(0, risk.redundancyLossProbability - risk.dataLossProbability);
    const tolerance = rebuildExposure(input.level, shape, active)?.tolerance ?? 0;
    const readScale =
      shape.parityDrives > 0 && shape.rebuildReadDrives > 0
        ? Math.max(0, shape.rebuildReadDrives - tolerance) / shape.rebuildReadDrives
        : 1;
    const stillToRead = (waitSeconds + rebuildSeconds / 2) / degradedSeconds;
    const ureAfter = ureChance(rebuildReadBytes * 8 * readScale * stillToRead, input.ureExponent);
    failureThenReadErrorProbability = exactlyUsedUp * ureAfter;
  }
  // Per drive failure, data is lost to further failures, a fatal read error,
  // or a failure followed by a read error.
  const readErrorLoss = shape.canRebuild
    ? shape.ureFatal
      ? ureProbability
      : (failureThenReadErrorProbability ?? 0)
    : 0;
  const lossPerFailureWithReadErrors = shape.canRebuild
    ? 1 - (1 - risk.dataLossProbability) * (1 - readErrorLoss)
    : 1;
  const annualDataLossWithReadErrorsProbability =
    1 - Math.exp(-failuresPerYear * lossPerFailureWithReadErrors);

  return {
    ok: true,
    active,
    ...shape,
    driveBytes,
    rawBytes,
    usableBeforeReserve,
    reserveBytes,
    usableBytes,
    protectionBytes,
    spareBytes,
    efficiencyOfActive: active > 0 ? usableBeforeReserve / (active * driveBytes) : 0,
    efficiencyOfRaw: rawBytes > 0 ? usableBytes / rawBytes : 0,
    readIops,
    writeIops,
    seqReadMBps,
    seqWriteMBps,
    rebuildSeconds,
    rebuildRateMBps,
    rebuildReadBytes,
    annualDataLossProbability,
    waitSeconds,
    degradedSeconds,
    resilverFraction,
    ureProbability,
    ...risk,
    failureThenReadErrorProbability,
    annualDataLossWithReadErrorsProbability,
    caution: cautionFor(input.level, shape, ureProbability, driveBytes),
    zfsFillBytes: zfs ? usableBytes * 0.8 : null,
    zfsPaddingBytes,
    zfsSlopBytes,
  };
}

function sequentialRead(level: RaidLevel, active: number, dataDrives: number, seq: number): number {
  if (level === "jbod" || level === "raid0" || level === "raid1" || level === "raid10" || level === "raid01") {
    return active * seq;
  }
  return dataDrives * seq;
}

function sequentialWrite(
  level: RaidLevel,
  active: number,
  dataDrives: number,
  mirrorWidth: MirrorWidth,
  seq: number,
): number {
  if (level === "jbod" || level === "raid0") return active * seq;
  if (level === "raid1") return seq;
  if (level === "raid10") return (active / mirrorWidth) * seq;
  return dataDrives * seq;
}

function ureChance(bits: number, exponent: number): number {
  if (!(bits > 0)) return 0;
  const lambda = bits / 10 ** exponent;
  if (lambda > 40) return 1;
  return 1 - Math.exp(-lambda);
}

export type CompareRow = {
  level: RaidLevel;
  groups: number;
  mirrorWidth: MirrorWidth;
  calc: Calculation;
};

export function compare(raw: Inputs): CompareRow[] {
  const input = coerce(raw);
  const active = input.driveCount - input.spares;
  return LEVEL_ORDER.map((level) => {
    const next: Inputs = { ...input, level };
    if (level !== input.level) {
      if (level === "raid10") {
        const options = mirrorOptions(active);
        next.mirrorWidth = options[0] ?? 2;
      }
      if (level === "raid50" || level === "raid60") {
        const options = groupOptions(level, active);
        next.groups = options[0] ?? 2;
      }
    }
    return {
      level,
      groups: next.groups,
      mirrorWidth: next.mirrorWidth,
      calc: calculate(next),
    };
  });
}

export function cellRole(
  level: RaidLevel,
  drive: number,
  stripe: number,
  active: number,
  groups: number,
  mirrorWidth: MirrorWidth,
): CellRole {
  if (level === "jbod" || level === "raid0") return "data";
  if (level === "raid1") return drive === 0 ? "data" : "mirror";
  if (level === "raid10") return drive % mirrorWidth === 0 ? "data" : "mirror";
  if (level === "raid01") return drive < active / 2 ? "data" : "mirror";

  const parityCount = level === "raid6" || level === "raidz2" || level === "raid60" ? 2 : level === "raidz3" ? 3 : 1;
  const span = level === "raid50" || level === "raid60" ? active / groups : active;
  const local = (level === "raid50" || level === "raid60") ? drive % span : drive;
  const start = stripe % span;
  for (let k = 0; k < parityCount; k += 1) {
    if (local === (start + k) % span) {
      if (k === 0) return "parity";
      if (k === 1) return "parity2";
      return "parity3";
    }
  }
  return "data";
}

export function stripeRows(level: RaidLevel, active: number): number {
  if (
    level === "raid5" ||
    level === "raid6" ||
    level === "raid50" ||
    level === "raid60" ||
    level === "raidz1" ||
    level === "raidz2" ||
    level === "raidz3"
  ) {
    return Math.min(Math.max(active, 1), 4);
  }
  return 1;
}

const DECIMAL: { unit: Unit; size: number }[] = [
  { unit: "PB", size: UNIT_BYTES.PB },
  { unit: "TB", size: UNIT_BYTES.TB },
  { unit: "GB", size: UNIT_BYTES.GB },
];

const BINARY: { unit: Unit; size: number }[] = [
  { unit: "PiB", size: UNIT_BYTES.PiB },
  { unit: "TiB", size: UNIT_BYTES.TiB },
  { unit: "GiB", size: UNIT_BYTES.GiB },
];

export function familyOf(unit: Unit): "decimal" | "binary" {
  return unit === "GiB" || unit === "TiB" || unit === "PiB" ? "binary" : "decimal";
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  const digits = abs >= 100 ? 1 : abs >= 10 ? 2 : 3;
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(n);
}

export function formatBytes(bytes: number, family: "decimal" | "binary"): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return family === "binary" ? "0 GiB" : "0 GB";
  const table = family === "binary" ? BINARY : DECIMAL;
  const pick = table.find((entry) => bytes >= entry.size) ?? table[table.length - 1];
  return `${formatNumber(bytes / pick.size)} ${pick.unit}`;
}

export function formatBoth(bytes: number, unit: Unit): { primary: string; secondary: string } {
  const family = familyOf(unit);
  const other = family === "binary" ? "decimal" : "binary";
  return {
    primary: formatBytes(bytes, family),
    secondary: formatBytes(bytes, other),
  };
}

export function formatIops(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000) return `${formatNumber(n / 1_000_000)}M`;
  if (n >= 10_000) return `${formatNumber(n / 1_000)}k`;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n));
}

export function formatRate(mbps: number): string {
  if (!Number.isFinite(mbps) || mbps <= 0) return "0 MB/s";
  if (mbps >= 1000) return `${formatNumber(mbps / 1000)} GB/s`;
  return `${formatNumber(mbps)} MB/s`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  if (seconds < 90) return `${Math.round(seconds)} sec`;
  const minutes = seconds / 60;
  if (minutes < 90) return `${Math.round(minutes)} min`;
  const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const hours = seconds / 3600;
  if (hours < 36) return `${oneDecimal.format(hours)} hr`;
  return `${oneDecimal.format(hours / 24)} days`;
}

export function formatChance(p: number): string {
  if (!Number.isFinite(p) || p <= 0) return "Negligible";
  if (p >= 0.995) return "Near certain";
  const pct = p * 100;
  if (pct >= 10) return `${formatNumber(pct)}%`;
  if (pct >= 1) return `${pct.toFixed(1)}%`;
  if (pct >= 0.01) return `${pct.toFixed(2)}%`;
  const n = 1 / p;
  if (n < 1_000_000) {
    return `1 in ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
  }
  return "Negligible";
}

/** formatChance for narrow table cells: "1 in 17k" rather than "1 in 17,005". */
export function formatChanceShort(p: number): string {
  if (!Number.isFinite(p) || p <= 0) return "≈ 0";
  if (p >= 0.995) return "~100%";
  if (p >= 0.0001) return formatChance(p);
  const n = 1 / p;
  if (n >= 1_000_000) return "≈ 0";
  return `1 in ${Math.round(n / 1000)}k`;
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return "0%";
  const pct = ratio * 100;
  if (pct >= 10) return `${formatNumber(pct)}%`;
  return `${pct.toFixed(1)}%`;
}

export function survivesLabel(guaranteed: number, best: number): string {
  if (guaranteed <= 0) return "None";
  if (best > guaranteed) return `${guaranteed} sure, ${best} best`;
  return guaranteed === 1 ? "1 drive" : `${guaranteed} drives`;
}

/**
 * What the capacity field accepts while typing: up to 12 whole digits and 6
 * decimals. Wide enough that any size converted between GB and PiB still fits,
 * so a unit change never leaves a value the field (or a share link) rejects.
 */
export const SIZE_INPUT_PATTERN = /^\d{0,12}(\.\d{0,6})?$/;

/** A complete capacity value: the typing pattern with at least one digit. */
export function isSizeText(text: string): boolean {
  return /^\d{1,12}(\.\d{1,6})?$/.test(text);
}

export function formatSizeInput(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  const rounded = Math.round(n * 1_000_000) / 1_000_000;
  if (rounded <= 0) return "";
  return String(rounded);
}

export function convertSize(value: number, from: Unit, to: Unit): number {
  if (!(value > 0)) return 0;
  return (value * UNIT_BYTES[from]) / UNIT_BYTES[to];
}

/**
 * The capacity text re-expressed in another unit, or null when the result
 * would round to zero or not fit the field. Callers keep the old unit then,
 * rather than silently losing the size.
 */
export function convertSizeText(text: string, from: Unit, to: Unit): string | null {
  const size = Number(text);
  if (!(size > 0) || from === to) return text;
  const out = formatSizeInput(convertSize(size, from, to));
  return out !== "" && isSizeText(out) ? out : null;
}

export function profileById(id: string): Profile | undefined {
  return PROFILES.find((profile) => profile.id === id);
}

export function matchingProfile(input: Pick<Inputs, "iops" | "seqMBps" | "rebuildMBps" | "ureExponent" | "afrPct">): Profile | undefined {
  return PROFILES.find(
    (profile) =>
      profile.iops === input.iops &&
      profile.seqMBps === input.seqMBps &&
      profile.rebuildMBps === input.rebuildMBps &&
      profile.ureExponent === input.ureExponent &&
      profile.afrPct === input.afrPct,
  );
}
