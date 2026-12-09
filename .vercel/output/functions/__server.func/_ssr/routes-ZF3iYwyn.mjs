import { i as __toESM } from "../_runtime.mjs";
import { K as require_react, b as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as Check, i as Copy, n as Plus, r as Minus, t as TriangleAlert } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-ZF3iYwyn.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var LEVEL_ORDER = [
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
	"jbod"
];
var UNITS = [
	"GB",
	"TB",
	"PB",
	"GiB",
	"TiB",
	"PiB"
];
var UNIT_BYTES = {
	GB: 1e9,
	TB: 0xe8d4a51000,
	PB: 0x38d7ea4c68000,
	GiB: 1024 ** 3,
	TiB: 1024 ** 4,
	PiB: 1024 ** 5
};
var PROFILES = [
	{
		id: "hdd72",
		label: "7.2K HDD",
		detail: "NL-SAS / SATA",
		iops: 80,
		seqMBps: 180,
		rebuildMBps: 120,
		ureExponent: 15,
		afrPct: .8
	},
	{
		id: "hdd10",
		label: "10K HDD",
		detail: "SAS",
		iops: 140,
		seqMBps: 200,
		rebuildMBps: 150,
		ureExponent: 16,
		afrPct: .6
	},
	{
		id: "ssd",
		label: "SATA SSD",
		detail: "Mixed use",
		iops: 2e4,
		seqMBps: 530,
		rebuildMBps: 400,
		ureExponent: 17,
		afrPct: .2
	},
	{
		id: "nvme",
		label: "NVMe",
		detail: "Enterprise",
		iops: 2e5,
		seqMBps: 3e3,
		rebuildMBps: 2e3,
		ureExponent: 17,
		afrPct: .15
	}
];
var LEVELS = {
	raid0: {
		name: "RAID 0",
		blurb: "Stripe. Any failure loses the set"
	},
	raid1: {
		name: "RAID 1",
		blurb: "Mirror. Every drive is a full copy"
	},
	raid5: {
		name: "RAID 5",
		blurb: "Single parity. Survives one failure"
	},
	raid6: {
		name: "RAID 6",
		blurb: "Dual parity. Survives two failures"
	},
	raid10: {
		name: "RAID 10",
		blurb: "Striped mirrors. Fast rebuild"
	},
	raid50: {
		name: "RAID 50",
		blurb: "Striped RAID 5 groups"
	},
	raid60: {
		name: "RAID 60",
		blurb: "Striped RAID 6 groups"
	},
	raid01: {
		name: "RAID 01",
		blurb: "Mirrored stripes. Harsher than RAID 10"
	},
	raidz1: {
		name: "RAID-Z1",
		blurb: "ZFS single parity"
	},
	raidz2: {
		name: "RAID-Z2",
		blurb: "ZFS dual parity"
	},
	raidz3: {
		name: "RAID-Z3",
		blurb: "ZFS triple parity"
	},
	jbod: {
		name: "JBOD",
		blurb: "Concatenated. No redundancy"
	}
};
var YEAR_SECONDS = 31557600;
function isLevel(value) {
	return typeof value === "string" && LEVEL_ORDER.includes(value);
}
function isUnit(value) {
	return typeof value === "string" && UNITS.includes(value);
}
function mirrorOptions(active) {
	const out = [];
	if (active >= 4 && active % 2 === 0) out.push(2);
	if (active >= 6 && active % 3 === 0) out.push(3);
	return out;
}
function groupOptions(level, active) {
	const minSize = level === "raid50" ? 3 : 4;
	const out = [];
	const maxGroups = Math.floor(active / minSize);
	for (let groups = 2; groups <= maxGroups; groups += 1) if (active % groups === 0) out.push(groups);
	return out;
}
function clamp(n, min, max) {
	if (!Number.isFinite(n)) return min;
	return Math.min(max, Math.max(min, n));
}
function clampInt(n, min, max) {
	return Math.round(clamp(n, min, max));
}
function coerce(input) {
	const driveCount = clampInt(input.driveCount, 1, 240);
	const spares = clampInt(input.spares, 0, Math.max(0, driveCount - 1));
	const active = driveCount - spares;
	let mirrorWidth = input.mirrorWidth === 3 ? 3 : 2;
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
		iops: clamp(input.iops, 0, 5e6),
		seqMBps: clamp(input.seqMBps, 1, 1e5),
		rebuildMBps: clamp(input.rebuildMBps, 1, 1e5),
		ureExponent: clampInt(input.ureExponent, 12, 20),
		afrPct: clamp(input.afrPct, 0, 20),
		driveSize: Number.isFinite(input.driveSize) ? Math.max(0, input.driveSize) : 0
	};
}
function shapeOf(input, active) {
	const { level } = input;
	const fail = (reason) => ({
		ok: false,
		reason
	});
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
				rebuildReadDrives: 0
			})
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
				rebuildReadDrives: 0
			})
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
				faultSummary: extra === 1 ? "Survives 1 drive failure. The second failure loses the pair." : `Survives ${extra} drive failures. Every drive holds a full copy.`,
				canRebuild: true,
				ureFatal: true,
				rebuildReadDrives: 1
			})
		};
	}
	if (level === "raid5" || level === "raidz1") {
		if (active < 3) return fail(`${LEVELS[level].name} needs at least 3 active drives. You have ${active}.`);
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
				arrangement: zfs ? `RAID-Z1 vdev, ${active} drives` : `Single parity across ${active} drives`,
				faultSummary: "Survives 1 drive failure. A second failure, or a read error during rebuild, loses data.",
				canRebuild: true,
				ureFatal: true,
				rebuildReadDrives: active - 1
			})
		};
	}
	if (level === "raid6" || level === "raidz2") {
		if (active < 4) return fail(`${LEVELS[level].name} needs at least 4 active drives. You have ${active}.`);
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
				arrangement: zfs ? `RAID-Z2 vdev, ${active} drives` : `Dual parity across ${active} drives`,
				faultSummary: "Survives 2 drive failures. One read error during a single-drive rebuild is repaired by the remaining parity.",
				canRebuild: true,
				ureFatal: false,
				rebuildReadDrives: active - 1
			})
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
				rebuildReadDrives: active - 1
			})
		};
	}
	if (level === "raid10") {
		const options = mirrorOptions(active);
		if (options.length === 0) return fail(`RAID 10 needs an even active count for 2-way mirrors, or a multiple of 3 (at least 6) for 3-way. You have ${active}.`);
		const width = options.includes(input.mirrorWidth) ? input.mirrorWidth : options[0];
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
				faultSummary: best > guaranteed ? `Survives ${guaranteed} failure${guaranteed === 1 ? "" : "s"} for certain, and up to ${best} if no mirror group is lost entirely.` : `Survives ${guaranteed} drive failure${guaranteed === 1 ? "" : "s"}.`,
				canRebuild: true,
				ureFatal: true,
				rebuildReadDrives: 1
			})
		};
	}
	if (level === "raid01") {
		if (active < 4 || active % 2 !== 0) return fail(`RAID 01 needs an even number of active drives, at least 4. You have ${active}.`);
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
				rebuildReadDrives: 1
			})
		};
	}
	if (level === "raid50" || level === "raid60") {
		const dual = level === "raid60";
		const options = groupOptions(level, active);
		if (options.length === 0) {
			const minSize = dual ? 4 : 3;
			return fail(`${LEVELS[level].name} needs at least two equal groups of ${minSize} or more drives. ${active} active drives do not divide that way.`);
		}
		const groups = options.includes(input.groups) ? input.groups : options[0];
		const groupSize = active / groups;
		const parityDrives = groups * (dual ? 2 : 1);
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
				faultSummary: dual ? `Survives 2 failures anywhere. Each RAID 6 group can lose 2 drives, so the best case is ${best}.` : `Survives 1 failure for certain. A second failure in the same RAID 5 group loses the array. Best case is ${best}, one per group.`,
				canRebuild: true,
				ureFatal: !dual,
				rebuildReadDrives: groupSize - 1
			})
		};
	}
	return fail("Unknown RAID level.");
}
function base(partial) {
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
		rebuildReadDrives: partial.rebuildReadDrives
	};
}
function extraFailure(input, shape, active, pEach) {
	const { level } = input;
	const { groupSize, mirrorWidth } = shape;
	if (!shape.canRebuild || pEach <= 0) return {
		probability: 0,
		detail: shape.canRebuild ? "No annual failure rate is set, so drive-failure odds during the rebuild are not estimated." : "There is nothing to rebuild."
	};
	if (level === "raid1") {
		const copiesLeft = active - 1;
		if (copiesLeft <= 1) return {
			probability: 1 - (1 - pEach) ** 1,
			detail: "The remaining mirror is the only copy. If it fails during the rebuild, the pair is gone."
		};
		return {
			probability: pEach ** copiesLeft,
			detail: `One more failure still leaves a copy. Data loss needs ${copiesLeft === 2 ? "both remaining mirrors" : `all ${copiesLeft} remaining mirrors`} to fail during the rebuild.`
		};
	}
	if (level === "raid10") {
		if (mirrorWidth === 2) return {
			probability: pEach,
			detail: "Only the mirror partner matters. A failure in any other group does not take the array down."
		};
		return {
			probability: pEach ** 2,
			detail: "Both other members of the degraded mirror group would have to fail before the rebuild finishes."
		};
	}
	if (level === "raid01") {
		const leg = active / 2;
		return {
			probability: 1 - (1 - pEach) ** leg,
			detail: `Any of the ${leg} drives in the surviving stripe, failing during the rebuild, loses the array.`
		};
	}
	if (level === "raid5" || level === "raidz1" || level === "raid50") {
		const count = level === "raid50" ? groupSize - 1 : active - 1;
		return {
			probability: 1 - (1 - pEach) ** count,
			detail: level === "raid50" ? `Any of the other ${count} drives in the degraded RAID 5 group, failing now, loses the array.` : `Any of the other ${count} drives failing during the rebuild loses the array.`
		};
	}
	if (level === "raid6" || level === "raidz2" || level === "raid60") {
		const count = level === "raid60" ? groupSize - 1 : active - 1;
		return {
			probability: 1 - (1 - pEach) ** count,
			detail: `Chance one of the ${count} exposed drives fails before the rebuild finishes. The volume stays up, on its last parity${level === "raid60" ? " in that group" : ""}.`
		};
	}
	if (level === "raidz3") {
		const count = active - 1;
		return {
			probability: 1 - (1 - pEach) ** count,
			detail: `Chance a second drive fails during the rebuild (${count} exposed). Two parity blocks would still remain.`
		};
	}
	return {
		probability: 0,
		detail: ""
	};
}
function cautionFor(level, shape, ure, driveBytes) {
	if (!shape.canRebuild || ure < .05) return null;
	const large = driveBytes >= 2 * UNIT_BYTES.TB;
	if (shape.ureFatal && (level === "raid5" || level === "raid50" || level === "raidz1") && large) return "Single parity has to read every surviving byte to rebuild a drive this size. One unrecoverable read error during that pass can lose the stripe. Dual parity repairs that error.";
	if (shape.ureFatal && (level === "raid1" || level === "raid10" || level === "raid01")) return "Rebuild copies the surviving mirror. A read error on that copy loses the data, because there is no extra parity to repair it.";
	if (!shape.ureFatal && ure >= .25) return "A read error is fairly likely on a rebuild this large. The extra parity is what absorbs it, so the volume stays consistent.";
	return null;
}
function calculate(raw) {
	const input = coerce(raw);
	const active = input.driveCount - input.spares;
	const shaped = shapeOf(input, active);
	if (!shaped.ok) return {
		ok: false,
		active,
		reason: shaped.reason
	};
	if (!(input.driveSize > 0)) return {
		ok: false,
		active,
		reason: "Enter a drive capacity greater than zero."
	};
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
	const seqWriteMBps = sequentialWrite(input.level, active, shape.dataDrives, shape.mirrorWidth, input.seqMBps);
	const rebuildReadBytes = shape.canRebuild ? shape.rebuildReadDrives * driveBytes : 0;
	const rebuildSeconds = shape.canRebuild ? driveBytes / (input.rebuildMBps * 1e6) : 0;
	const ureProbability = shape.canRebuild ? ureChance(rebuildReadBytes * 8, input.ureExponent) : 0;
	const extra = extraFailure(input, shape, active, shape.canRebuild ? input.afrPct / 100 * (rebuildSeconds / YEAR_SECONDS) : 0);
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
		zfsFillBytes: zfs ? usableBytes * .8 : null
	};
}
function sequentialRead(level, active, dataDrives, seq) {
	if (level === "jbod" || level === "raid0" || level === "raid1" || level === "raid10" || level === "raid01") return active * seq;
	return dataDrives * seq;
}
function sequentialWrite(level, active, dataDrives, mirrorWidth, seq) {
	if (level === "jbod" || level === "raid0") return active * seq;
	if (level === "raid1") return seq;
	if (level === "raid10") return active / mirrorWidth * seq;
	return dataDrives * seq;
}
function ureChance(bits, exponent) {
	if (!(bits > 0)) return 0;
	const lambda = bits / 10 ** exponent;
	if (lambda > 40) return 1;
	return 1 - Math.exp(-lambda);
}
function compare(raw) {
	const input = coerce(raw);
	const active = input.driveCount - input.spares;
	return LEVEL_ORDER.map((level) => {
		const next = {
			...input,
			level
		};
		if (level !== input.level) {
			if (level === "raid10") next.mirrorWidth = mirrorOptions(active)[0] ?? 2;
			if (level === "raid50" || level === "raid60") next.groups = groupOptions(level, active)[0] ?? 2;
		}
		return {
			level,
			groups: next.groups,
			mirrorWidth: next.mirrorWidth,
			calc: calculate(next)
		};
	});
}
function cellRole(level, drive, stripe, active, groups, mirrorWidth) {
	if (level === "jbod" || level === "raid0") return "data";
	if (level === "raid1") return drive === 0 ? "data" : "mirror";
	if (level === "raid10") return drive % mirrorWidth === 0 ? "data" : "mirror";
	if (level === "raid01") return drive < active / 2 ? "data" : "mirror";
	const parityCount = level === "raid6" || level === "raidz2" || level === "raid60" ? 2 : level === "raidz3" ? 3 : 1;
	const span = level === "raid50" || level === "raid60" ? active / groups : active;
	const local = level === "raid50" || level === "raid60" ? drive % span : drive;
	const start = stripe % span;
	for (let k = 0; k < parityCount; k += 1) if (local === (start + k) % span) {
		if (k === 0) return "parity";
		if (k === 1) return "parity2";
		return "parity3";
	}
	return "data";
}
function stripeRows(level, active) {
	if (level === "raid5" || level === "raid6" || level === "raid50" || level === "raid60" || level === "raidz1" || level === "raidz2" || level === "raidz3") return Math.min(Math.max(active, 1), 4);
	return 1;
}
var DECIMAL = [
	{
		unit: "PB",
		size: UNIT_BYTES.PB
	},
	{
		unit: "TB",
		size: UNIT_BYTES.TB
	},
	{
		unit: "GB",
		size: UNIT_BYTES.GB
	}
];
var BINARY = [
	{
		unit: "PiB",
		size: UNIT_BYTES.PiB
	},
	{
		unit: "TiB",
		size: UNIT_BYTES.TiB
	},
	{
		unit: "GiB",
		size: UNIT_BYTES.GiB
	}
];
function familyOf(unit) {
	return unit === "GiB" || unit === "TiB" || unit === "PiB" ? "binary" : "decimal";
}
function formatNumber(n) {
	if (!Number.isFinite(n)) return "—";
	const abs = Math.abs(n);
	const digits = abs >= 100 ? 1 : abs >= 10 ? 2 : 3;
	return new Intl.NumberFormat("en-US", {
		maximumFractionDigits: digits,
		minimumFractionDigits: 0
	}).format(n);
}
function formatBytes(bytes, family) {
	if (!Number.isFinite(bytes) || bytes <= 0) return family === "binary" ? "0 GiB" : "0 GB";
	const table = family === "binary" ? BINARY : DECIMAL;
	const pick = table.find((entry) => bytes >= entry.size) ?? table[table.length - 1];
	return `${formatNumber(bytes / pick.size)} ${pick.unit}`;
}
function formatBoth(bytes, unit) {
	const family = familyOf(unit);
	const other = family === "binary" ? "decimal" : "binary";
	return {
		primary: formatBytes(bytes, family),
		secondary: formatBytes(bytes, other)
	};
}
function formatIops(n) {
	if (!Number.isFinite(n) || n <= 0) return "0";
	if (n >= 1e6) return `${formatNumber(n / 1e6)}M`;
	if (n >= 1e4) return `${formatNumber(n / 1e3)}k`;
	return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n));
}
function formatRate(mbps) {
	if (!Number.isFinite(mbps) || mbps <= 0) return "0 MB/s";
	if (mbps >= 1e3) return `${formatNumber(mbps / 1e3)} GB/s`;
	return `${formatNumber(mbps)} MB/s`;
}
function formatDuration(seconds) {
	if (!Number.isFinite(seconds) || seconds <= 0) return "—";
	if (seconds < 90) return `${Math.round(seconds)} sec`;
	const minutes = seconds / 60;
	if (minutes < 90) return `${Math.round(minutes)} min`;
	const hours = seconds / 3600;
	if (hours < 36) return `${formatNumber(hours)} hr`;
	return `${formatNumber(hours / 24)} days`;
}
function formatChance(p) {
	if (!Number.isFinite(p) || p <= 0) return "Negligible";
	if (p >= .995) return "Near certain";
	const pct = p * 100;
	if (pct >= 10) return `${formatNumber(pct)}%`;
	if (pct >= 1) return `${pct.toFixed(1)}%`;
	if (pct >= .01) return `${pct.toFixed(2)}%`;
	const n = 1 / p;
	if (n < 1e6) return `1 in ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
	return "Negligible";
}
function formatPercent(ratio) {
	if (!Number.isFinite(ratio) || ratio <= 0) return "0%";
	const pct = ratio * 100;
	if (pct >= 10) return `${formatNumber(pct)}%`;
	return `${pct.toFixed(1)}%`;
}
function survivesLabel(guaranteed, best) {
	if (guaranteed <= 0) return "None";
	if (best > guaranteed) return `${guaranteed} sure, ${best} best`;
	return guaranteed === 1 ? "1 drive" : `${guaranteed} drives`;
}
function formatSizeInput(n) {
	if (!Number.isFinite(n) || n <= 0) return "";
	const rounded = Math.round(n * 1e4) / 1e4;
	return String(rounded);
}
function convertSize(value, from, to) {
	if (!(value > 0)) return 0;
	return value * UNIT_BYTES[from] / UNIT_BYTES[to];
}
function summaryText(input, calc) {
	const name = LEVELS[input.level].name;
	const spare = input.spares > 0 ? `, ${input.spares} hot spare${input.spares === 1 ? "" : "s"}` : "";
	if (!calc.ok) return `${input.driveCount} drives${spare} cannot be built as ${name}. ${calc.reason}`;
	const usable = formatBoth(calc.usableBytes, input.driveUnit);
	const raw = formatBytes(calc.rawBytes, familyOf(input.driveUnit));
	const size = formatSizeInput(input.driveSize);
	const reserve = input.reservePct > 0 ? ` after a ${formatNumber(input.reservePct)}% reserve` : "";
	const ure = calc.canRebuild ? calc.ureFatal ? `Chance of an unrecoverable read error during that rebuild, at 1 in 10^${input.ureExponent} bits: ${formatChance(calc.ureProbability)}. On this layout that error can lose data.` : `Chance of a read error during that rebuild, at 1 in 10^${input.ureExponent} bits: ${formatChance(calc.ureProbability)}. Extra parity repairs a single error.` : "A failure is not rebuildable.";
	return [
		`${input.driveCount} × ${size} ${input.driveUnit}${spare}, ${name}. ${calc.arrangement}.`,
		`Usable ${usable.primary} (${usable.secondary})${reserve}, ${formatPercent(calc.efficiencyOfRaw)} of ${raw} installed.`,
		calc.faultSummary,
		calc.canRebuild ? `Rebuilding one drive at ${formatNumber(input.rebuildMBps)} MB/s takes about ${formatDuration(calc.rebuildSeconds)}.` : "There is no rebuild.",
		ure,
		"Planning model only. The controller, the filesystem, and the workload move the real numbers."
	].join(" ");
}
function profileById(id) {
	return PROFILES.find((profile) => profile.id === id);
}
function matchingProfile(input) {
	return PROFILES.find((profile) => profile.iops === input.iops && profile.seqMBps === input.seqMBps && profile.rebuildMBps === input.rebuildMBps && profile.ureExponent === input.ureExponent && profile.afrPct === input.afrPct);
}
var STORAGE_KEY = "raid-calculator-v1";
var DEFAULT_PROFILE = PROFILES[0];
var DEFAULTS = {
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
	afrPct: DEFAULT_PROFILE.afrPct
};
var RESERVE_PRESETS = [
	0,
	5,
	10,
	20
];
var URE_PRESETS = [
	14,
	15,
	16,
	17
];
function toInputs(saved) {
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
		afrPct: saved.afrPct
	};
}
function loadSaved() {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		if (!isLevel(parsed.level) || !isUnit(parsed.driveUnit)) return null;
		if (typeof parsed.sizeText !== "string") return null;
		return {
			...DEFAULTS,
			...parsed,
			level: parsed.level,
			driveUnit: parsed.driveUnit,
			mirrorWidth: parsed.mirrorWidth === 3 ? 3 : 2
		};
	} catch {
		return null;
	}
}
function Calculator() {
	const [saved, setSaved] = (0, import_react.useState)(DEFAULTS);
	const [hydrated, setHydrated] = (0, import_react.useState)(false);
	const [copied, setCopied] = (0, import_react.useState)(false);
	const [assumptionsOpen, setAssumptionsOpen] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const stored = loadSaved();
		if (stored) setSaved(stored);
		setHydrated(true);
	}, []);
	(0, import_react.useEffect)(() => {
		if (!hydrated) return;
		localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
	}, [saved, hydrated]);
	const inputs = (0, import_react.useMemo)(() => toInputs(saved), [saved]);
	const calc = (0, import_react.useMemo)(() => calculate(inputs), [inputs]);
	const rows = (0, import_react.useMemo)(() => compare(inputs), [inputs]);
	const active = saved.driveCount - saved.spares;
	const profile = matchingProfile(inputs);
	(0, import_react.useEffect)(() => {
		const coerced = coerce(inputs);
		setSaved((current) => {
			if (current.driveCount === coerced.driveCount && current.spares === coerced.spares && current.groups === coerced.groups && current.mirrorWidth === coerced.mirrorWidth) return current;
			return {
				...current,
				driveCount: coerced.driveCount,
				spares: coerced.spares,
				groups: coerced.groups,
				mirrorWidth: coerced.mirrorWidth
			};
		});
	}, [inputs]);
	function patch(partial) {
		setSaved((current) => ({
			...current,
			...partial
		}));
	}
	function applyProfile(id) {
		const driveProfile = profileById(id);
		if (!driveProfile) return;
		patch({
			iops: driveProfile.iops,
			seqMBps: driveProfile.seqMBps,
			rebuildMBps: driveProfile.rebuildMBps,
			ureExponent: driveProfile.ureExponent,
			afrPct: driveProfile.afrPct
		});
	}
	function changeUnit(next) {
		setSaved((current) => {
			const size = Number(current.sizeText);
			if (!(size > 0) || next === current.driveUnit) return {
				...current,
				driveUnit: next
			};
			return {
				...current,
				driveUnit: next,
				sizeText: formatSizeInput(convertSize(size, current.driveUnit, next))
			};
		});
	}
	async function copySummary() {
		const text = summaryText(inputs, calc);
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1600);
		} catch {
			setCopied(false);
		}
	}
	const mirrorChoices = mirrorOptions(active);
	const nestedLevel = saved.level === "raid50" || saved.level === "raid60" ? saved.level : null;
	const groupChoices = nestedLevel ? groupOptions(nestedLevel, active) : [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: "flex items-end justify-between gap-4",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "max-w-xl",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-xl font-semibold tracking-tight text-foreground",
					children: "RAID calculator"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-1 text-sm text-muted",
					children: "Usable capacity, how many failures the set can take, and what a rebuild actually risks."
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => setSaved(DEFAULTS),
				className: "motion h-11 shrink-0 rounded-md border border-line px-3 text-sm text-muted hover:border-line-strong hover:text-foreground",
				children: "Reset"
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid items-start gap-6 lg:grid-cols-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-4 lg:col-span-1 lg:col-start-1",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-line bg-surface p-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-sm font-medium text-foreground",
							children: "Drives"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-3 flex flex-col gap-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stepper, {
									label: "Drive count",
									value: saved.driveCount,
									min: 1,
									max: 240,
									onChange: (driveCount) => patch({ driveCount })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stepper, {
									label: "Hot spares",
									hint: `${active} active`,
									value: saved.spares,
									min: 0,
									max: Math.max(0, saved.driveCount - 1),
									onChange: (spares) => patch({ spares })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									htmlFor: "drive-size",
									className: "text-xs text-subtle",
									children: "Capacity each"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-2 flex gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											id: "drive-size",
											inputMode: "decimal",
											autoComplete: "off",
											value: saved.sizeText,
											onChange: (event) => {
												const next = event.target.value;
												if (/^\d{0,4}(\.\d{0,4})?$/.test(next)) patch({ sizeText: next });
											},
											className: "h-11 min-w-0 flex-1 rounded-md border border-line bg-background px-3 font-mono text-sm text-foreground"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
											className: "sr-only",
											htmlFor: "drive-unit",
											children: "Unit"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
											id: "drive-unit",
											value: saved.driveUnit,
											onChange: (event) => changeUnit(event.target.value),
											className: "h-11 rounded-md border border-line bg-background px-2 font-mono text-sm text-foreground",
											children: [
												"TB",
												"GB",
												"PB",
												"TiB",
												"GiB",
												"PiB"
											].map((unit) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: unit,
												children: unit
											}, unit))
										})
									]
								})] })
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-line bg-surface p-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-sm font-medium text-foreground",
								children: "Layout"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-3 grid grid-cols-2 gap-2",
								children: LEVEL_ORDER.map((level) => {
									const selected = saved.level === level;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										"aria-pressed": selected,
										onClick: () => patch({ level }),
										className: "motion min-h-11 rounded-md border px-3 py-2 text-left " + (selected ? "border-line-strong bg-elevated text-foreground" : "border-line bg-background text-muted hover:border-line-strong hover:text-foreground"),
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-sm font-medium",
											children: LEVELS[level].name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "mt-0.5 block text-xs leading-snug text-subtle",
											children: LEVELS[level].blurb
										})]
									}, level);
								})
							}),
							saved.level === "raid10" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-subtle",
									children: "Mirror width"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "mt-2 flex gap-2",
									children: [2, 3].map((width) => {
										const enabled = mirrorChoices.includes(width);
										const selected = saved.mirrorWidth === width && enabled;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: !enabled,
											"aria-pressed": selected,
											onClick: () => patch({ mirrorWidth: width }),
											className: "motion h-11 flex-1 rounded-md border px-3 text-sm disabled:cursor-not-allowed disabled:opacity-40 " + (selected ? "border-line-strong bg-elevated text-foreground" : "border-line bg-background text-muted hover:border-line-strong"),
											children: [width, "-way"]
										}, width);
									})
								})]
							}) : null,
							nestedLevel && groupChoices.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-subtle",
									children: "Parity groups"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "mt-2 flex flex-col gap-2",
									children: groupChoices.map((groups) => {
										const selected = saved.groups === groups;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											"aria-pressed": selected,
											onClick: () => patch({ groups }),
											className: "motion h-11 rounded-md border px-3 text-left text-sm " + (selected ? "border-line-strong bg-elevated text-foreground" : "border-line bg-background text-muted hover:border-line-strong"),
											children: [
												groups,
												" groups of ",
												active / groups
											]
										}, groups);
									})
								})]
							}) : null
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-xl border border-line bg-surface p-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-sm font-medium text-foreground",
								children: "Drive profile"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 text-xs text-subtle",
								children: "Fills the performance and failure assumptions."
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-3 grid grid-cols-2 gap-2",
								children: PROFILES.map((item) => {
									const selected = profile?.id === item.id;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										"aria-pressed": selected,
										onClick: () => applyProfile(item.id),
										className: "motion min-h-11 rounded-md border px-3 py-2 text-left " + (selected ? "border-line-strong bg-elevated" : "border-line bg-background hover:border-line-strong"),
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-sm text-foreground",
											children: item.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-xs text-subtle",
											children: item.detail
										})]
									}, item.id);
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-expanded": assumptionsOpen,
								onClick: () => setAssumptionsOpen((open) => !open),
								className: "motion mt-4 h-11 w-full rounded-md border border-line text-sm text-muted hover:border-line-strong hover:text-foreground",
								children: assumptionsOpen ? "Hide assumptions" : "Edit assumptions"
							}),
							assumptionsOpen ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-4 flex flex-col gap-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NumberEdit, {
										id: "iops",
										label: "Random IOPS / drive",
										value: saved.iops,
										min: 0,
										max: 5e6,
										onChange: (iops) => patch({ iops })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NumberEdit, {
										id: "seq",
										label: "Sequential MB/s / drive",
										value: saved.seqMBps,
										min: 1,
										max: 1e5,
										onChange: (seqMBps) => patch({ seqMBps })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NumberEdit, {
										id: "rebuild",
										label: "Rebuild MB/s",
										value: saved.rebuildMBps,
										min: 1,
										max: 1e5,
										onChange: (rebuildMBps) => patch({ rebuildMBps })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-subtle",
										children: "Unrecoverable read error"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mt-2 grid grid-cols-4 gap-2",
										children: URE_PRESETS.map((exp) => {
											const selected = saved.ureExponent === exp;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												"aria-pressed": selected,
												onClick: () => patch({ ureExponent: exp }),
												className: "motion h-11 rounded-md border font-mono text-xs " + (selected ? "border-line-strong bg-elevated text-foreground" : "border-line bg-background text-muted"),
												children: ["10^", exp]
											}, exp);
										})
									})] }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NumberEdit, {
										id: "afr",
										label: "Annual failure rate %",
										value: saved.afrPct,
										min: 0,
										max: 20,
										decimals: true,
										onChange: (afrPct) => patch({ afrPct })
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-subtle",
											children: "Capacity held back"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "mt-2 grid grid-cols-4 gap-2",
											children: RESERVE_PRESETS.map((pct) => {
												const selected = saved.reservePct === pct;
												return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													"aria-pressed": selected,
													onClick: () => patch({ reservePct: pct }),
													className: "motion h-11 rounded-md border font-mono text-sm " + (selected ? "border-line-strong bg-elevated text-foreground" : "border-line bg-background text-muted"),
													children: [pct, "%"]
												}, pct);
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "mt-2 text-xs text-subtle",
											children: "5% is a typical ext reserve. 20% is a ZFS fill target."
										})
									] })
								]
							}) : null
						]
					})
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-4 lg:col-span-2 lg:col-start-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResultHero, {
						saved,
						calc,
						onCopy: copySummary,
						copied
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompareCard, {
						rows,
						unit: saved.driveUnit,
						selected: saved.level,
						onPick: (level, groups, mirrorWidth) => patch({
							level,
							groups,
							mirrorWidth
						})
					}),
					calc.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayoutCard, {
							saved,
							calc
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PerformanceCard, {
							saved,
							calc
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RiskCard, {
							saved,
							calc
						})
					] }) : null
				]
			})]
		})]
	});
}
function ResultHero({ saved, calc, onCopy, copied }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-xl border border-line bg-surface p-5",
		"aria-live": "polite",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-sm font-medium text-foreground",
					children: "Usable"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: onCopy,
					className: "motion inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-accent px-3 text-sm font-medium text-accent-foreground hover:opacity-90",
					children: [copied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {
						className: "size-4",
						"aria-hidden": "true"
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, {
						className: "size-4",
						"aria-hidden": "true"
					}), copied ? "Copied" : "Copy summary"]
				})]
			}),
			calc.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeroFigures, {
				saved,
				calc
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 max-w-md text-sm text-muted",
				children: calc.reason
			}),
			calc.ok ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CapacityBar, {
					calc,
					unit: saved.driveUnit
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
					className: "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
							label: "Survives",
							value: survivesLabel(calc.guaranteedFaults, calc.bestCaseFaults)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
							label: "Of raw",
							value: formatPercent(calc.efficiencyOfRaw)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
							label: "Write penalty",
							value: `×${calc.writePenalty}`
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
							label: "Rebuild",
							value: calc.canRebuild ? formatDuration(calc.rebuildSeconds) : "None"
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-4 text-sm text-muted",
					children: calc.faultSummary
				})
			] }) : null
		]
	});
}
function HeroFigures({ saved, calc }) {
	const usable = formatBoth(calc.usableBytes, saved.driveUnit);
	const formula = `${formatNumber(calc.dataDrives)} × ${saved.sizeText || "0"} ${saved.driveUnit}`;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-mono text-3xl font-medium tracking-tight text-foreground tabular-nums",
				children: usable.primary
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-1 font-mono text-sm text-muted tabular-nums",
				children: [usable.secondary, saved.reservePct > 0 ? ` after ${formatNumber(saved.reservePct)}% held back` : ""]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-2 text-sm text-subtle",
				children: [
					formula,
					" of data",
					calc.zfsFillBytes != null && saved.reservePct < 20 ? `. At an 80% ZFS fill: ${formatBytes(calc.zfsFillBytes, familyOf(saved.driveUnit))}` : ""
				]
			})
		]
	});
}
function CapacityBar({ calc, unit }) {
	const total = calc.rawBytes || 1;
	const family = familyOf(unit);
	const segments = [
		{
			key: "usable",
			className: "bg-foreground",
			bytes: calc.usableBytes,
			label: "Usable"
		},
		{
			key: "reserve",
			className: "bg-subtle",
			bytes: calc.reserveBytes,
			label: "Held back"
		},
		{
			key: "protection",
			className: "bg-parity",
			bytes: calc.protectionBytes,
			label: "Parity / mirror"
		},
		{
			key: "spare",
			className: "bg-line-strong",
			bytes: calc.spareBytes,
			label: "Hot spare"
		}
	].filter((segment) => segment.bytes > 0);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex h-3 overflow-hidden rounded-full bg-elevated",
			"aria-hidden": "true",
			children: segments.map((segment) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: segment.className,
				style: { width: `${segment.bytes / total * 100}%` }
			}, segment.key))
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
			className: "mt-3 flex flex-col gap-2",
			children: [segments.map((segment) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				className: "flex items-center justify-between gap-3 text-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex items-center gap-2 text-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: `h-2 w-2 rounded-full ${segment.className}`,
						"aria-hidden": "true"
					}), segment.label]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-mono text-foreground tabular-nums",
					children: formatBytes(segment.bytes, family)
				})]
			}, segment.key)), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				className: "flex items-center justify-between gap-3 border-t border-line pt-2 text-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-muted",
					children: "Raw installed"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-mono text-foreground tabular-nums",
					children: formatBytes(calc.rawBytes, family)
				})]
			})]
		})]
	});
}
function LayoutCard({ saved, calc }) {
	const showGrid = calc.active > 0 && calc.active <= 36;
	const rows = stripeRows(saved.level, calc.active);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-xl border border-line bg-surface p-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-sm font-medium text-foreground",
				children: "Stripe map"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-1 text-sm text-muted",
				children: [calc.arrangement, ". Letters are one stripe cycle, not dedicated disks."]
			}),
			showGrid ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4 max-w-full overflow-x-auto rounded-lg bg-background p-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex w-max flex-col gap-1",
					children: [Array.from({ length: rows }, (_, stripe) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex gap-1",
						children: Array.from({ length: calc.active }, (_, drive) => {
							const role = cellRole(saved.level, drive, stripe, calc.active, calc.groups, calc.mirrorWidth);
							const letter = roleLetter(role);
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								"data-role": role,
								title: `Drive ${drive + 1}, ${roleName(role)}`,
								className: "cell flex h-7 w-7 items-center justify-center rounded-sm font-mono text-xs",
								children: letter
							}, drive);
						})
					}, stripe)), saved.spares > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-2 flex gap-1",
						children: Array.from({ length: saved.spares }, (_, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							"data-role": "spare",
							title: "Hot spare",
							className: "cell flex h-7 w-7 items-center justify-center rounded-sm font-mono text-xs",
							children: "S"
						}, index))
					}) : null]
				})
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm text-muted",
				children: "Too many drives to draw one by one. The mix is in the bar above."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-3 text-xs text-subtle",
				children: ["D data · P parity · Q second parity · R third parity · M mirror", saved.spares > 0 ? " · S hot spare" : ""]
			})
		]
	});
}
function PerformanceCard({ saved, calc }) {
	const zfs = saved.level === "raidz1" || saved.level === "raidz2" || saved.level === "raidz3";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-xl border border-line bg-surface p-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-sm font-medium text-foreground",
				children: "Theoretical performance"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-1 text-sm text-muted",
				children: [
					formatIops(saved.iops),
					" random IOPS and ",
					formatRate(saved.seqMBps),
					" sequential per drive. No controller limit."
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
				className: "mt-4 grid grid-cols-2 gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
						label: "Random read",
						value: `${formatIops(calc.readIops)} IOPS`
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
						label: "Random write",
						value: `${formatIops(calc.writeIops)} IOPS`
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
						label: "Sequential read",
						value: formatRate(calc.seqReadMBps)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
						label: "Sequential write",
						value: formatRate(calc.seqWriteMBps)
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-4 text-xs leading-relaxed text-subtle",
				children: [
					"Random writes divide by the penalty, so each host write becomes ",
					calc.writePenalty,
					" disk operation",
					calc.writePenalty === 1 ? "" : "s",
					". Sequential writes assume a full stripe, with no read-modify-write.",
					saved.level === "jbod" ? " JBOD numbers are aggregate. One sequential stream stays on a single disk." : "",
					zfs ? " ZFS stripe width varies per write, so this is the RAID 5/6 stand-in, not a ZFS iostat model." : ""
				]
			})
		]
	});
}
function RiskCard({ saved, calc }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-xl border border-line bg-surface p-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-sm font-medium text-foreground",
				children: "Rebuild risk"
			}),
			calc.canRebuild ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
				className: "mt-4 flex flex-col gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
							className: "text-xs text-subtle",
							children: "Time for one drive"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", {
							className: "mt-1 font-mono text-sm text-foreground tabular-nums",
							children: [
								formatDuration(calc.rebuildSeconds),
								" at ",
								formatNumber(saved.rebuildMBps),
								" MB/s"
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", {
							className: "mt-1 text-sm text-muted",
							children: [
								"Reads ",
								formatBytes(calc.rebuildReadBytes, familyOf(saved.driveUnit)),
								" from",
								" ",
								calc.rebuildReadDrives === 1 ? "1 drive" : `${calc.rebuildReadDrives} drives`,
								".",
								saved.level === "raid50" || saved.level === "raid60" ? " Only the failed group is read." : ""
							]
						})
					] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dt", {
						className: "text-xs text-subtle",
						children: [
							"Unrecoverable read, 1 in 10^",
							saved.ureExponent,
							" bits"
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", {
						className: "mt-1 font-mono text-sm text-foreground tabular-nums",
						children: [formatChance(calc.ureProbability), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "ml-2 font-sans text-muted",
							children: calc.ureFatal ? "Can lose data" : "Repaired by extra parity"
						})]
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
							className: "text-xs text-subtle",
							children: "Another drive fails during the rebuild"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
							className: "mt-1 font-mono text-sm text-foreground tabular-nums",
							children: formatChance(calc.extraFailureProbability)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
							className: "mt-1 text-sm text-muted",
							children: calc.extraFailureDetail
						})
					] })
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm text-muted",
				children: "Nothing to rebuild. A failed drive takes its data with it."
			}),
			calc.caution ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 flex gap-3 rounded-lg border border-line bg-background p-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
					className: "mt-0.5 size-4 shrink-0 text-warn",
					"aria-hidden": "true"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-muted",
					children: calc.caution
				})]
			}) : null
		]
	});
}
function CompareCard({ rows, unit, selected, onPick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "rounded-xl border border-line bg-surface p-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-sm font-medium text-foreground",
				children: "Same drives, other layouts"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 text-sm text-muted",
				children: "Usable space if you only change the RAID level."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 grid grid-cols-4 gap-2 px-3 text-xs text-subtle",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Level" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-right",
						children: "Usable"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-right",
						children: "Survives"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-right",
						children: "Of raw"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-1 flex flex-col gap-1",
				children: rows.map((row) => {
					const current = row.level === selected;
					const ok = row.calc.ok;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						disabled: !ok,
						"aria-current": current ? "true" : void 0,
						onClick: () => onPick(row.level, row.groups, row.mirrorWidth),
						className: "motion grid min-h-11 grid-cols-4 items-center gap-2 rounded-md border px-3 py-2 text-left disabled:cursor-not-allowed " + (current ? "border-line-strong bg-elevated" : "border-transparent hover:border-line hover:bg-background"),
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block truncate text-sm text-foreground",
									children: LEVELS[row.level].name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block truncate text-xs text-subtle",
									children: ok ? row.calc.arrangement : row.calc.reason
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-right font-mono text-sm text-foreground tabular-nums",
								children: ok ? formatBytes(row.calc.usableBytes, familyOf(unit)) : "—"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-right text-sm text-muted",
								children: ok ? survivesLabel(row.calc.guaranteedFaults, row.calc.bestCaseFaults) : "—"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-right font-mono text-sm text-muted tabular-nums",
								children: ok ? formatPercent(row.calc.efficiencyOfRaw) : "—"
							})
						]
					}, row.level);
				})
			})
		]
	});
}
function Stat({ label, value }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-lg bg-background px-3 py-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
			className: "text-xs text-subtle",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
			className: "mt-1 font-mono text-sm text-foreground tabular-nums",
			children: value
		})]
	});
}
function Stepper({ label, hint, value, min, max, onChange }) {
	const [text, setText] = (0, import_react.useState)(String(value));
	(0, import_react.useEffect)(() => {
		setText(String(value));
	}, [value]);
	function commit(raw) {
		if (raw === "") {
			onChange(min);
			setText(String(min));
			return;
		}
		const n = Number(raw);
		const next = Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
		onChange(next);
		setText(String(next));
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-baseline justify-between gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
			className: "text-xs text-subtle",
			htmlFor: `step-${label}`,
			children: label
		}), hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-xs text-subtle",
			children: hint
		}) : null]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-2 flex h-11 overflow-hidden rounded-md border border-line bg-background",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				"aria-label": `Decrease ${label}`,
				disabled: value <= min,
				onClick: () => onChange(Math.max(min, value - 1)),
				className: "motion flex w-11 items-center justify-center text-muted disabled:opacity-40 hover:text-foreground",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, {
					className: "size-4",
					"aria-hidden": "true"
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				id: `step-${label}`,
				inputMode: "numeric",
				autoComplete: "off",
				value: text,
				onChange: (event) => {
					const next = event.target.value;
					if (!/^\d{0,3}$/.test(next)) return;
					setText(next);
					if (next === "") return;
					const n = Number(next);
					if (n >= min && n <= max) onChange(n);
				},
				onBlur: () => commit(text),
				className: "w-full bg-transparent text-center font-mono text-sm text-foreground outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				"aria-label": `Increase ${label}`,
				disabled: value >= max,
				onClick: () => onChange(Math.min(max, value + 1)),
				className: "motion flex w-11 items-center justify-center text-muted disabled:opacity-40 hover:text-foreground",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {
					className: "size-4",
					"aria-hidden": "true"
				})
			})
		]
	})] });
}
function NumberEdit({ id, label, value, min, max, decimals, onChange }) {
	const [text, setText] = (0, import_react.useState)(String(value));
	(0, import_react.useEffect)(() => {
		setText(String(value));
	}, [value]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
		htmlFor: id,
		className: "text-xs text-subtle",
		children: label
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
		id,
		inputMode: decimals ? "decimal" : "numeric",
		autoComplete: "off",
		value: text,
		onChange: (event) => {
			const next = event.target.value;
			if (!(decimals ? /^\d{0,3}(\.\d{0,2})?$/.test(next) : /^\d{0,7}$/.test(next))) return;
			setText(next);
			if (next === "" || next === ".") return;
			const n = Number(next);
			if (n >= min && n <= max) onChange(n);
		},
		onBlur: () => {
			const n = Number(text);
			const next = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
			onChange(next);
			setText(String(next));
		},
		className: "mt-2 h-11 w-full rounded-md border border-line bg-background px-3 font-mono text-sm text-foreground"
	})] });
}
function roleLetter(role) {
	if (role === "parity") return "P";
	if (role === "parity2") return "Q";
	if (role === "parity3") return "R";
	if (role === "mirror") return "M";
	if (role === "spare") return "S";
	return "D";
}
function roleName(role) {
	if (role === "parity") return "parity";
	if (role === "parity2") return "second parity";
	if (role === "parity3") return "third parity";
	if (role === "mirror") return "mirror";
	if (role === "spare") return "hot spare";
	return "data";
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calculator, {});
}
//#endregion
export { Home as component };
