import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { decodeShare, encodeShare, type Settings } from "./share.ts";

const SETTINGS: Settings = {
  level: "raid60",
  driveCount: 24,
  sizeText: "18",
  driveUnit: "TB",
  spares: 0,
  groups: 3,
  mirrorWidth: 3,
  reservePct: 10,
  iops: 140,
  seqMBps: 200,
  rebuildMBps: 150,
  ureExponent: 16,
  afrPct: 0.6,
};

function token(payload: string): string {
  return btoa(payload).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

describe("share links", () => {
  it("carry every setting, including groups, mirrors, reserve and the drive profile", () => {
    assert.deepEqual(decodeShare(encodeShare(SETTINGS)), SETTINGS);
  });

  it("carry sizes too long for the old 4-digit limit", () => {
    const big = { ...SETTINGS, sizeText: "8000000", driveUnit: "GB" as const };
    assert.deepEqual(decodeShare(encodeShare(big)), big);
  });

  it("still open links made before every setting was included", () => {
    assert.deepEqual(decodeShare(token("raid6|12|1|8|TB")), {
      level: "raid6",
      driveCount: 12,
      spares: 1,
      sizeText: "8",
      driveUnit: "TB",
    });
  });

  it("reject out-of-range or malformed settings", () => {
    const parts = encodeShare(SETTINGS);
    assert.notEqual(decodeShare(parts), null);
    assert.equal(decodeShare(token("raid60|24|0|18|TB|3|4|10|140|200|150|16|0.6")), null);
    assert.equal(decodeShare(token("raid60|24|0|18|TB|3|3|10|140|200|150|99|0.6")), null);
    assert.equal(decodeShare(token("raid60|24|0|18|TB|3|3|10|140|200|150|16|")), null);
    assert.equal(decodeShare(token("raid60|24|0|18|TB|3|3")), null);
  });

  it("reject bad core fields and garbage", () => {
    assert.equal(decodeShare(token("raid9|12|0|8|TB")), null);
    assert.equal(decodeShare(token("raid6|12|12|8|TB")), null);
    assert.equal(decodeShare(token("raid6|12|0|8|XB")), null);
    assert.equal(decodeShare("not a token!"), null);
    assert.equal(decodeShare("foo"), null);
  });
});
