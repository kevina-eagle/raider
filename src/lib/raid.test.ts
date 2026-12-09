import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  atLeastFailures,
  calculate,
  formatChanceShort,
  formatDuration,
  raidzDataFraction,
  zfsSlop,
  convertSizeText,
  isSizeText,
  SIZE_INPUT_PATTERN,
  type Calculation,
  type Inputs,
} from "./raid.ts";

const TB = 1_000_000_000_000;

function inputs(partial: Partial<Inputs>): Inputs {
  return {
    level: "raid6",
    driveCount: 12,
    driveSize: 8,
    driveUnit: "TB",
    spares: 0,
    groups: 2,
    mirrorWidth: 2,
    reservePct: 0,
    iops: 80,
    seqMBps: 180,
    rebuildMBps: 120,
    ureExponent: 15,
    afrPct: 0.8,
    // No replacement wait and a full pool, so older tests see a plain rebuild.
    replaceHours: 0,
    fillPct: 100,
    rebuildSpeedPct: 100,
    ...partial,
  };
}

function ok(partial: Partial<Inputs>): Extract<Calculation, { ok: true }> {
  const calc = calculate(inputs(partial));
  assert.ok(calc.ok, calc.ok ? "" : calc.reason);
  return calc;
}

describe("capacity", () => {
  it("RAID 6 keeps all but two drives for data", () => {
    const calc = ok({ level: "raid6" });
    assert.equal(calc.usableBytes, 10 * 8 * TB);
    assert.equal(calc.guaranteedFaults, 2);
  });

  it("RAID 60 splits into equal RAID 6 groups", () => {
    const calc = ok({ level: "raid60", driveCount: 24, groups: 3 });
    assert.equal(calc.groupSize, 8);
    assert.equal(calc.parityDrives, 6);
    assert.equal(calc.dataDrives, 18);
    assert.equal(calc.bestCaseFaults, 6);
  });

  it("hot spares are excluded from the array", () => {
    const calc = ok({ level: "raid5", driveCount: 6, spares: 1 });
    assert.equal(calc.active, 5);
    assert.equal(calc.usableBytes, 4 * 8 * TB);
    assert.equal(calc.spareBytes, 8 * TB);
  });

  it("RAID 10 with 3-way mirrors survives two failures for certain", () => {
    const calc = ok({ level: "raid10", mirrorWidth: 3 });
    assert.equal(calc.groups, 4);
    assert.equal(calc.guaranteedFaults, 2);
    assert.equal(calc.bestCaseFaults, 8);
    assert.equal(calc.usableBytes, 4 * 8 * TB);
  });
});

describe("read errors during a mirror rebuild", () => {
  it("are fatal for a two-way RAID 1", () => {
    assert.equal(ok({ level: "raid1", driveCount: 2 }).ureFatal, true);
  });

  it("are not fatal for a three-way RAID 1, which still has a spare copy", () => {
    assert.equal(ok({ level: "raid1", driveCount: 3 }).ureFatal, false);
  });

  it("are fatal for RAID 10 with 2-way mirrors", () => {
    assert.equal(ok({ level: "raid10", mirrorWidth: 2 }).ureFatal, true);
  });

  it("are not fatal for RAID 10 with 3-way mirrors", () => {
    assert.equal(ok({ level: "raid10", mirrorWidth: 3 }).ureFatal, false);
  });

  it("a 3-way mirror warning talks about the extra copy, not parity", () => {
    // 20 TB at 1 in 10^14 makes a read error likely enough to warn about.
    const calc = ok({ level: "raid1", driveCount: 3, driveSize: 20, ureExponent: 14 });
    assert.ok(calc.caution);
    assert.match(calc.caution, /mirror copy/);
    assert.doesNotMatch(calc.caution, /parity/);
  });
});

describe("RAID 01 rebuild", () => {
  it("re-copies the whole surviving stripe", () => {
    const calc = ok({ level: "raid01", driveCount: 8 });
    assert.equal(calc.rebuildReadDrives, 4);
    assert.equal(calc.rebuildReadBytes, 4 * 8 * TB);
  });

  it("has more read-error exposure than RAID 10 on the same drives", () => {
    const raid01 = ok({ level: "raid01", driveCount: 8 });
    const raid10 = ok({ level: "raid10", driveCount: 8 });
    assert.equal(raid10.rebuildReadBytes, 8 * TB);
    assert.ok(raid01.ureProbability > raid10.ureProbability);
  });
});

describe("random IOPS", () => {
  it("RAID 6 reads from every drive and pays the write penalty", () => {
    const calc = ok({ level: "raid6" });
    assert.equal(calc.readIops, 12 * 80);
    assert.equal(calc.writeIops, (12 * 80) / 6);
  });

  for (const level of ["raidz1", "raidz2", "raidz3"] as const) {
    it(`a ${level} vdev gives about one drive's random IOPS, with no write penalty`, () => {
      const calc = ok({ level });
      assert.equal(calc.readIops, 80);
      assert.equal(calc.writePenalty, 1);
      assert.equal(calc.writeIops, 80);
    });
  }
});

describe("atLeastFailures", () => {
  it("handles the edges", () => {
    assert.equal(atLeastFailures(3, 0, 0.1), 1);
    assert.equal(atLeastFailures(3, 4, 0.1), 0);
    assert.equal(atLeastFailures(3, 1, 0), 0);
  });

  it("matches the binomial tail", () => {
    assert.ok(Math.abs(atLeastFailures(2, 2, 0.1) - 0.01) < 1e-12);
    // 1 - 0.9^5 - 5 × 0.1 × 0.9^4
    assert.ok(Math.abs(atLeastFailures(5, 2, 0.1) - 0.08146) < 1e-9);
  });

  it("keeps very small probabilities instead of rounding them to zero", () => {
    const p = 1e-9;
    const twoOfEleven = atLeastFailures(11, 2, p);
    assert.ok(twoOfEleven > 0);
    assert.ok(Math.abs(twoOfEleven - 55 * p * p) / (55 * p * p) < 1e-6);
  });
});

describe("failures during a rebuild", () => {
  const YEAR = 365.25 * 24 * 3600;
  const pEach = (calc: Extract<Calculation, { ok: true }>) => (0.8 / 100) * (calc.rebuildSeconds / YEAR);

  it("RAID 5: any further failure loses data, so there is no separate redundancy figure", () => {
    const calc = ok({ level: "raid5" });
    assert.ok(Math.abs(calc.dataLossProbability - (1 - (1 - pEach(calc)) ** 11)) < 1e-15);
    assert.equal(calc.redundancyLossProbability, null);
  });

  it("RAID 6: data loss needs two more failures; one more only uses up redundancy", () => {
    const calc = ok({ level: "raid6" });
    const p = pEach(calc);
    assert.equal(calc.dataLossProbability, atLeastFailures(11, 2, p));
    assert.equal(calc.redundancyLossProbability, atLeastFailures(11, 1, p));
    assert.ok(calc.dataLossProbability < (calc.redundancyLossProbability ?? 0) / 100);
  });

  it("RAID 6's redundancy figure is what RAID 5 reports as data loss", () => {
    const raid5 = ok({ level: "raid5" });
    const raid6 = ok({ level: "raid6" });
    assert.ok(Math.abs((raid6.redundancyLossProbability ?? 0) - raid5.dataLossProbability) < 1e-15);
  });

  it("RAID-Z3 needs three more failures to lose data", () => {
    const calc = ok({ level: "raidz3" });
    assert.equal(calc.dataLossProbability, atLeastFailures(11, 3, pEach(calc)));
    assert.equal(calc.redundancyLossProbability, atLeastFailures(11, 2, pEach(calc)));
  });

  it("RAID 60 only counts the degraded group", () => {
    const calc = ok({ level: "raid60", driveCount: 24, groups: 3 });
    assert.equal(calc.dataLossProbability, atLeastFailures(7, 2, pEach(calc)));
  });

  it("mirrors: a 2-way pair has no redundancy figure, a 3-way mirror does", () => {
    const pair = ok({ level: "raid1", driveCount: 2 });
    assert.equal(pair.redundancyLossProbability, null);
    const triple = ok({ level: "raid1", driveCount: 3 });
    const p = pEach(triple);
    assert.ok(Math.abs(triple.dataLossProbability - p * p) < 1e-20);
    assert.equal(triple.redundancyLossProbability, atLeastFailures(2, 1, p));
  });

  it("is not estimated without an annual failure rate", () => {
    const calc = ok({ level: "raid6", afrPct: 0 });
    assert.equal(calc.dataLossProbability, 0);
    assert.equal(calc.redundancyLossProbability, 0);
  });

  it("RAID 0 has nothing to rebuild", () => {
    const calc = ok({ level: "raid0" });
    assert.equal(calc.dataLossProbability, 0);
    assert.equal(calc.redundancyLossProbability, null);
  });
});

describe("time running degraded", () => {
  const YEAR = 365.25 * 24 * 3600;

  it("without a hot spare, the wait for a replacement counts as exposure", () => {
    const calc = ok({ level: "raid5", replaceHours: 24 });
    assert.equal(calc.waitSeconds, 24 * 3600);
    assert.equal(calc.degradedSeconds, 24 * 3600 + calc.rebuildSeconds);
    const p = (0.8 / 100) * (calc.degradedSeconds / YEAR);
    assert.ok(Math.abs(calc.dataLossProbability - atLeastFailures(11, 1, p)) < 1e-15);
  });

  it("a hot spare starts the rebuild at once, so there is no wait", () => {
    const calc = ok({ level: "raid5", driveCount: 13, spares: 1, replaceHours: 72 });
    assert.equal(calc.waitSeconds, 0);
    assert.equal(calc.degradedSeconds, calc.rebuildSeconds);
  });

  it("a hot spare lowers the data-loss risk of the same array", () => {
    const noSpare = ok({ level: "raid5", driveCount: 12, replaceHours: 72 });
    const withSpare = ok({ level: "raid5", driveCount: 13, spares: 1, replaceHours: 72 });
    assert.equal(noSpare.active, withSpare.active);
    assert.ok(withSpare.dataLossProbability < noSpare.dataLossProbability / 3);
  });

  it("the wait does not change rebuild time or read-error odds", () => {
    const quick = ok({ level: "raid6", replaceHours: 0 });
    const slow = ok({ level: "raid6", replaceHours: 168 });
    assert.equal(slow.rebuildSeconds, quick.rebuildSeconds);
    assert.equal(slow.ureProbability, quick.ureProbability);
    assert.ok(slow.redundancyLossProbability! > quick.redundancyLossProbability!);
  });

  it("durations show at most one decimal", () => {
    assert.equal(formatDuration(9.259 * 3600), "9.3 hr");
    assert.equal(formatDuration(1.772 * 86400), "1.8 days");
    assert.equal(formatDuration(24 * 3600), "24 hr");
  });

  it("RAID 0 has nothing to wait for", () => {
    assert.equal(ok({ level: "raid0", replaceHours: 24 }).degradedSeconds, 0);
  });
});

describe("rebuild under load", () => {
  it("a busy array rebuilds slower, which widens the risk window", () => {
    const idle = ok({ level: "raid6" });
    const busy = ok({ level: "raid6", rebuildSpeedPct: 50 });
    assert.equal(busy.rebuildRateMBps, 60);
    assert.ok(Math.abs(busy.rebuildSeconds - idle.rebuildSeconds * 2) < 1e-6);
    assert.equal(busy.ureProbability, idle.ureProbability);
    assert.ok(busy.redundancyLossProbability! > idle.redundancyLossProbability!);
  });

  it("is kept between 10% and 100%", () => {
    assert.equal(ok({ level: "raid5", rebuildSpeedPct: 0 }).rebuildRateMBps, 12);
    assert.equal(ok({ level: "raid5", rebuildSpeedPct: 200 }).rebuildRateMBps, 120);
  });
});

describe("annual data loss", () => {
  it("is every drive failure times its chance of turning into data loss", () => {
    const calc = ok({ level: "raid5" });
    const failures = 12 * 0.008;
    const expected = 1 - Math.exp(-failures * calc.dataLossProbability);
    assert.ok(Math.abs(calc.annualDataLossProbability - expected) < 1e-15);
  });

  it("without redundancy, any drive failure loses data", () => {
    const calc = ok({ level: "raid0" });
    assert.ok(Math.abs(calc.annualDataLossProbability - (1 - Math.exp(-12 * 0.008))) < 1e-12);
  });

  it("ranks levels by redundancy", () => {
    const r5 = ok({ level: "raid5" }).annualDataLossProbability;
    const r6 = ok({ level: "raid6" }).annualDataLossProbability;
    const z3 = ok({ level: "raidz3" }).annualDataLossProbability;
    const r0 = ok({ level: "raid0" }).annualDataLossProbability;
    assert.ok(r0 > r5 && r5 > r6 && r6 > z3 && z3 > 0);
  });

  it("has a short form for the comparison table", () => {
    assert.equal(formatChanceShort(1 / 17_005), "1 in 17k");
    assert.equal(formatChanceShort(0.092), "9.2%");
    assert.equal(formatChanceShort(1e-8), "≈ 0");
    assert.equal(formatChanceShort(0), "≈ 0");
  });

  it("is zero when the failure rate is zero", () => {
    assert.equal(ok({ level: "raid5", afrPct: 0 }).annualDataLossProbability, 0);
  });
});

describe("ZFS usable space", () => {
  it("matches how ZFS lays out a 128 KiB block on 4K sectors", () => {
    // 6-wide RAID-Z2: 4 data columns divide 32 sectors evenly, no padding.
    assert.equal(raidzDataFraction(6, 2), 341 / 512);
    // 12-wide RAID-Z2: 32 + 8 parity = 40 sectors, padded to 42.
    assert.equal(raidzDataFraction(12, 2), 390 / 512);
    // 5-wide RAID-Z1: 32 + 8 = 40 sectors, already a multiple of 2.
    assert.equal(raidzDataFraction(5, 1), 409 / 512);
  });

  it("caps the reserved slop at 128 GiB and keeps a 128 MiB floor", () => {
    const GiB = 1024 ** 3;
    assert.equal(zfsSlop(80 * TB), 128 * GiB);
    assert.equal(zfsSlop(1 * TB), TB / 32);
    assert.equal(zfsSlop(100 * 1024 ** 2), 50 * 1024 ** 2);
  });

  it("takes padding and slop off RAID-Z usable space", () => {
    const calc = ok({ level: "raidz2" });
    const pool = 12 * 8 * TB * (390 / 512);
    assert.ok(Math.abs(calc.zfsPaddingBytes! - (10 * 8 * TB - pool)) < 1);
    assert.equal(calc.zfsSlopBytes, 128 * 1024 ** 3);
    assert.ok(Math.abs(calc.usableBeforeReserve - (pool - 128 * 1024 ** 3)) < 1);
    assert.ok(calc.usableBytes < 10 * 8 * TB * 0.96);
  });

  it("still accounts for every raw byte", () => {
    for (const level of ["raidz1", "raidz2", "raidz3"] as const) {
      const calc = ok({ level, driveCount: 13, spares: 1, reservePct: 10 });
      const parts =
        calc.usableBytes +
        calc.reserveBytes +
        calc.protectionBytes +
        calc.spareBytes +
        calc.zfsPaddingBytes! +
        calc.zfsSlopBytes!;
      assert.ok(Math.abs(parts - calc.rawBytes) < 1, level);
    }
  });

  it("leaves other levels as data drives × size", () => {
    const calc = ok({ level: "raid6" });
    assert.equal(calc.zfsPaddingBytes, null);
    assert.equal(calc.usableBeforeReserve, 10 * 8 * TB);
  });
});

describe("a further failure, then a read error", () => {
  it("counts for RAID 6: redundancy used up, then an error in the rest of the rebuild", () => {
    const calc = ok({ level: "raid6", replaceHours: 24 });
    const exactly = calc.redundancyLossProbability! - calc.dataLossProbability;
    const stillToRead = (calc.waitSeconds + calc.rebuildSeconds / 2) / calc.degradedSeconds;
    // One surviving drive fewer to read: 10 of the 11.
    const bits = calc.rebuildReadBytes * 8 * (10 / 11) * stillToRead;
    const expected = exactly * (1 - Math.exp(-bits / 1e15));
    assert.ok(Math.abs(calc.failureThenReadErrorProbability! - expected) < 1e-15);
    assert.ok(calc.failureThenReadErrorProbability! > calc.dataLossProbability);
  });

  it("does not apply where one read error already loses data", () => {
    assert.equal(ok({ level: "raid5" }).failureThenReadErrorProbability, null);
    assert.equal(ok({ level: "raid0" }).failureThenReadErrorProbability, null);
  });
});

describe("annual data loss including read errors", () => {
  it("adds the fatal read-error chance for single parity", () => {
    const calc = ok({ level: "raid5" });
    const perFailure = 1 - (1 - calc.dataLossProbability) * (1 - calc.ureProbability);
    const expected = 1 - Math.exp(-12 * 0.008 * perFailure);
    assert.ok(Math.abs(calc.annualDataLossWithReadErrorsProbability - expected) < 1e-12);
    assert.ok(calc.annualDataLossWithReadErrorsProbability > 100 * calc.annualDataLossProbability);
  });

  it("keeps dual parity far below single parity", () => {
    const r5 = ok({ level: "raid5" }).annualDataLossWithReadErrorsProbability;
    const r6 = ok({ level: "raid6" }).annualDataLossWithReadErrorsProbability;
    assert.ok(r6 > ok({ level: "raid6" }).annualDataLossProbability);
    assert.ok(r6 < r5 / 100);
  });

  it("changes nothing without redundancy", () => {
    const calc = ok({ level: "raid0" });
    assert.equal(calc.annualDataLossWithReadErrorsProbability, calc.annualDataLossProbability);
  });
});

describe("ZFS pool fill", () => {
  it("a half-full pool resilvers half of each drive", () => {
    const full = ok({ level: "raidz2", fillPct: 100 });
    const half = ok({ level: "raidz2", fillPct: 50 });
    assert.equal(half.resilverFraction, 0.5);
    assert.equal(half.rebuildSeconds, full.rebuildSeconds / 2);
    assert.equal(half.rebuildReadBytes, full.rebuildReadBytes / 2);
    assert.ok(half.ureProbability < full.ureProbability);
  });

  it("does not affect other levels, which rebuild the whole drive", () => {
    const calc = ok({ level: "raid6", fillPct: 50 });
    assert.equal(calc.resilverFraction, null);
    assert.equal(calc.rebuildReadBytes, 11 * 8 * TB);
  });

  it("is kept between 1% and 100%", () => {
    assert.equal(ok({ level: "raidz1", fillPct: 0 }).resilverFraction, 0.01);
    assert.equal(ok({ level: "raidz1", fillPct: 150 }).resilverFraction, 1);
  });
});

describe("capacity text and unit changes", () => {
  it("converts to a smaller unit without overflowing the field", () => {
    assert.equal(convertSizeText("8", "PB", "GB"), "8000000");
    assert.ok(SIZE_INPUT_PATTERN.test("8000000"));
  });

  it("the largest input still fits after converting PiB to GB", () => {
    const out = convertSizeText("9999.999999", "PiB", "GB");
    assert.ok(out !== null && isSizeText(out), String(out));
  });

  it("keeps small sizes instead of rounding them to nothing", () => {
    assert.equal(convertSizeText("1", "GB", "PB"), "0.000001");
  });

  it("refuses a conversion that would round to zero", () => {
    assert.equal(convertSizeText("0.1", "GB", "PB"), null);
  });

  it("converts between decimal and binary units", () => {
    assert.equal(convertSizeText("8", "TB", "TiB"), "7.275958");
  });

  it("leaves the text alone for the same unit or an empty size", () => {
    assert.equal(convertSizeText("8", "TB", "TB"), "8");
    assert.equal(convertSizeText("", "TB", "GB"), "");
  });

  it("rejects more than 12 whole digits or 6 decimals", () => {
    assert.equal(SIZE_INPUT_PATTERN.test("1234567890123"), false);
    assert.equal(SIZE_INPUT_PATTERN.test("1.1234567"), false);
    assert.equal(isSizeText("."), false);
  });
});
