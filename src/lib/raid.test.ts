import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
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
