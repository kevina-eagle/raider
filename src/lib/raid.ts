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
      extraFailureProbability: number;
      extraFailureDetail: string;
      caution: string | null;
      zfsFillBytes: number | null;
    };

const YEAR_SECONDS = 365.25 * 24 * 3600;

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
        ureFatal: true,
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
        writePenalty: 4,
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
        writePenalty: 6,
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
        writePenalty: 8,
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
        ureFatal: true,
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
        rebuildReadDrives: 1,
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

function extraFailure(
  input: Inputs,
  shape: Shape,
  active: number,
  pEach: number,
): { probability: number; detail: string } {
  const { level } = input;
  const { groupSize, mirrorWidth } = shape;
  if (!shape.canRebuild || pEach <= 0) {
    return {
      probability: 0,
      detail: shape.canRebuild
        ? "No annual failure rate is set, so drive-failure odds during the rebuild are not estimated."
        : "There is nothing to rebuild.",
    };
  }

  if (level === "raid1") {
    const copiesLeft = active - 1;
    if (copiesLeft <= 1) {
      const probability = 1 - (1 - pEach) ** 1;
      return {
        probability,
        detail: "The remaining mirror is the only copy. If it fails during the rebuild, the pair is gone.",
      };
    }
    const probability = pEach ** copiesLeft;
    const copies =
      copiesLeft === 2 ? "both remaining mirrors" : `all ${copiesLeft} remaining mirrors`;
    return {
      probability,
      detail: `One more failure still leaves a copy. Data loss needs ${copies} to fail during the rebuild.`,
    };
  }

  if (level === "raid10") {
    if (mirrorWidth === 2) {
      return {
        probability: pEach,
        detail: "Only the mirror partner matters. A failure in any other group does not take the array down.",
      };
    }
    return {
      probability: pEach ** 2,
      detail: "Both other members of the degraded mirror group would have to fail before the rebuild finishes.",
    };
  }

  if (level === "raid01") {
    const leg = active / 2;
    return {
      probability: 1 - (1 - pEach) ** leg,
      detail: `Any of the ${leg} drives in the surviving stripe, failing during the rebuild, loses the array.`,
    };
  }

  if (level === "raid5" || level === "raidz1" || level === "raid50") {
    const count = level === "raid50" ? groupSize - 1 : active - 1;
    return {
      probability: 1 - (1 - pEach) ** count,
      detail:
        level === "raid50"
          ? `Any of the other ${count} drives in the degraded RAID 5 group, failing now, loses the array.`
          : `Any of the other ${count} drives failing during the rebuild loses the array.`,
    };
  }

  if (level === "raid6" || level === "raidz2" || level === "raid60") {
    const count = level === "raid60" ? groupSize - 1 : active - 1;
    return {
      probability: 1 - (1 - pEach) ** count,
      detail: `Chance one of the ${count} exposed drives fails before the rebuild finishes. The volume stays up, on its last parity${level === "raid60" ? " in that group" : ""}.`,
    };
  }

  if (level === "raidz3") {
    const count = active - 1;
    return {
      probability: 1 - (1 - pEach) ** count,
      detail: `Chance a second drive fails during the rebuild (${count} exposed). Two parity blocks would still remain.`,
    };
  }

  return { probability: 0, detail: "" };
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
    return "A read error is fairly likely on a rebuild this large. The extra parity is what absorbs it, so the volume stays consistent.";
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
  const usableBeforeReserve = shape.dataDrives * driveBytes;
  const reserveBytes = usableBeforeReserve * (input.reservePct / 100);
  const usableBytes = usableBeforeReserve - reserveBytes;
  const protectionBytes = (shape.parityDrives + shape.mirrorDrives) * driveBytes;
  const spareBytes = input.spares * driveBytes;
  const readIops = active * input.iops;
  const writeIops = shape.writePenalty > 0 ? readIops / shape.writePenalty : 0;

  const seqReadMBps = sequentialRead(input.level, active, shape.dataDrives, input.seqMBps);
  const seqWriteMBps = sequentialWrite(
    input.level,
    active,
    shape.dataDrives,
    shape.mirrorWidth,
    input.seqMBps,
  );

  const rebuildReadBytes = shape.canRebuild ? shape.rebuildReadDrives * driveBytes : 0;
  const rebuildSeconds = shape.canRebuild ? driveBytes / (input.rebuildMBps * 1_000_000) : 0;
  const ureProbability = shape.canRebuild
    ? ureChance(rebuildReadBytes * 8, input.ureExponent)
    : 0;
  const pEach = shape.canRebuild ? (input.afrPct / 100) * (rebuildSeconds / YEAR_SECONDS) : 0;
  const extra = extraFailure(input, shape, active, pEach);
  const zfs = input.level === "raidz1" || input.level === "raidz2" || input.level === "raidz3";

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
    rebuildReadBytes,
    ureProbability,
    extraFailureProbability: extra.probability,
    extraFailureDetail: extra.detail,
    caution: cautionFor(input.level, shape, ureProbability, driveBytes),
    zfsFillBytes: zfs ? usableBytes * 0.8 : null,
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
  const hours = seconds / 3600;
  if (hours < 36) return `${formatNumber(hours)} hr`;
  return `${formatNumber(hours / 24)} days`;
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

export function formatSizeInput(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  const rounded = Math.round(n * 10000) / 10000;
  return String(rounded);
}

export function convertSize(value: number, from: Unit, to: Unit): number {
  if (!(value > 0)) return 0;
  return (value * UNIT_BYTES[from]) / UNIT_BYTES[to];
}

export function summaryText(input: Inputs, calc: Calculation): string {
  const name = LEVELS[input.level].name;
  const spare =
    input.spares > 0 ? `, ${input.spares} hot spare${input.spares === 1 ? "" : "s"}` : "";
  if (!calc.ok) {
    return `${input.driveCount} drives${spare} cannot be built as ${name}. ${calc.reason}`;
  }
  const usable = formatBoth(calc.usableBytes, input.driveUnit);
  const raw = formatBytes(calc.rawBytes, familyOf(input.driveUnit));
  const size = formatSizeInput(input.driveSize);
  const reserve =
    input.reservePct > 0 ? ` after a ${formatNumber(input.reservePct)}% reserve` : "";
  const ure = calc.canRebuild
    ? calc.ureFatal
      ? `Chance of an unrecoverable read error during that rebuild, at 1 in 10^${input.ureExponent} bits: ${formatChance(calc.ureProbability)}. On this layout that error can lose data.`
      : `Chance of a read error during that rebuild, at 1 in 10^${input.ureExponent} bits: ${formatChance(calc.ureProbability)}. Extra parity repairs a single error.`
    : "A failure is not rebuildable.";
  return [
    `${input.driveCount} × ${size} ${input.driveUnit}${spare}, ${name}. ${calc.arrangement}.`,
    `Usable ${usable.primary} (${usable.secondary})${reserve}, ${formatPercent(calc.efficiencyOfRaw)} of ${raw} installed.`,
    calc.faultSummary,
    calc.canRebuild
      ? `Rebuilding one drive at ${formatNumber(input.rebuildMBps)} MB/s takes about ${formatDuration(calc.rebuildSeconds)}.`
      : "There is no rebuild.",
    ure,
    "Planning model only. The controller, the filesystem, and the workload move the real numbers.",
  ].join(" ");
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
