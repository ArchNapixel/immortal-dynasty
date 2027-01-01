/**
 * Overflow-proof normalized floating-point BigNum engine for Immortal Dynasty.
 *
 * Represents values as `m * 10^e` where either:
 *   - `m === 0` and `e === 0` (canonical zero), OR
 *   - `1 <= |m| < 10` and `e` is a finite integer.
 *
 * Supports Qi / Aether scaling across all 100 Major Realms (1,000 stages) without
 * IEEE-754 overflow (`1e308`) or silent `NaN`/`Infinity` propagation.
 */

export interface BigNum {
  readonly m: number;
  readonly e: number;
}

/** Compact canonical string format used in GameState serialization (e.g. `"4.25e67"`). */
export type SerializedBigNum = string;

export type PowerComparisonTier =
  | 'overwhelming'
  | 'stronger'
  | 'even'
  | 'weaker'
  | 'hopeless';

export interface RelativePowerBadge {
  readonly label: string;
  readonly ratio: number;
  readonly logGap: number;
  readonly realmSuppression: number;
  readonly tier: PowerComparisonTier;
}

const MAX_EXPONENT_DIFF = 16;

export const ZERO: BigNum = Object.freeze({ m: 0, e: 0 });
export const ONE: BigNum = Object.freeze({ m: 1, e: 0 });
export const TEN: BigNum = Object.freeze({ m: 1, e: 1 });

/**
 * Normalizes `(m, e)` into canonical `BigNum` form.
 * Throws `RangeError` if inputs are `NaN` or non-finite.
 */
export function fromMantissaExp(m: number, e: number): BigNum {
  if (!Number.isFinite(m) || !Number.isFinite(e)) {
    throw new RangeError(`BigNum requires finite mantissa and exponent (got m=${m}, e=${e})`);
  }

  if (m === 0) {
    return ZERO;
  }

  let mantissa = m;
  let exponent = Math.trunc(e);

  // Absorb fractional exponent if caller passed non-integer e
  const fracExp = e - exponent;
  if (fracExp !== 0) {
    mantissa *= Math.pow(10, fracExp);
  }

  const absM = Math.abs(mantissa);
  if (absM >= 10 || absM < 1) {
    const shift = Math.floor(Math.log10(absM));
    mantissa = mantissa / Math.pow(10, shift);
    exponent += shift;
  }

  // Guard against floating-point edge where division yields 10.0 or 0.9999999999999999
  if (Math.abs(mantissa) >= 10) {
    mantissa /= 10;
    exponent += 1;
  } else if (Math.abs(mantissa) < 1) {
    mantissa *= 10;
    exponent -= 1;
  }

  if (!Number.isFinite(mantissa) || !Number.isFinite(exponent)) {
    throw new RangeError(`BigNum normalization overflow (m=${m}, e=${e})`);
  }

  // Eliminate -0
  if (mantissa === 0) {
    return ZERO;
  }

  return Object.freeze({ m: mantissa, e: exponent });
}

/**
 * Converts a number, canonical string, or existing BigNum into a normalized BigNum.
 */
export function bn(value: number | string | BigNum): BigNum {
  if (typeof value === 'number') {
    return fromMantissaExp(value, 0);
  }
  if (typeof value === 'string') {
    return parseBigNum(value);
  }
  return fromMantissaExp(value.m, value.e);
}

/**
 * Parses a canonical string (e.g. `"4.25e67"`, `"-1.5e12"`, `"4200"`, `"0"`) into a BigNum.
 */
export function parseBigNum(raw: string): BigNum {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new RangeError('Cannot parse empty string as BigNum');
  }

  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(?:[eE]([+-]?\d+))?$/.exec(trimmed);
  if (!match) {
    throw new RangeError(`Invalid BigNum string: "${raw}"`);
  }

  const mantissa = Number(match[1]);
  const exponent = match[2] !== undefined ? Number.parseInt(match[2], 10) : 0;
  return fromMantissaExp(mantissa, exponent);
}

/**
 * Serializes a BigNum into a compact canonical string (e.g. `"4.25e67"`, `"0"`).
 */
export function serializeBigNum(x: BigNum): SerializedBigNum {
  if (x.m === 0) {
    return '0';
  }
  // Keep up to 12 significant digits to preserve precision without floating-point noise
  const mStr = Number(x.m.toPrecision(12)).toString();
  return x.e === 0 ? mStr : `${mStr}e${x.e}`;
}

export function isFiniteBigNum(x: BigNum): boolean {
  return Number.isFinite(x.m) && Number.isFinite(x.e);
}

export function isZero(x: BigNum): boolean {
  return x.m === 0;
}

export function isPositive(x: BigNum): boolean {
  return x.m > 0;
}

export function isNegative(x: BigNum): boolean {
  return x.m < 0;
}

export function neg(x: BigNum): BigNum {
  if (x.m === 0) return ZERO;
  return Object.freeze({ m: -x.m, e: x.e });
}

export function abs(x: BigNum): BigNum {
  if (x.m >= 0) return x;
  return Object.freeze({ m: -x.m, e: x.e });
}

export function cmp(a: BigNum, b: BigNum): -1 | 0 | 1 {
  if (a.m === 0 && b.m === 0) return 0;
  if (a.m === 0) return b.m > 0 ? -1 : 1;
  if (b.m === 0) return a.m > 0 ? 1 : -1;

  if (a.m > 0 && b.m < 0) return 1;
  if (a.m < 0 && b.m > 0) return -1;

  const sign = a.m > 0 ? 1 : -1;
  if (a.e !== b.e) {
    return a.e > b.e ? (sign as -1 | 1) : (-sign as -1 | 1);
  }

  const diff = a.m - b.m;
  if (Math.abs(diff) <= 1e-12) return 0;
  return diff > 0 ? 1 : -1;
}

export function eq(a: BigNum, b: BigNum): boolean {
  return cmp(a, b) === 0;
}

export function gt(a: BigNum, b: BigNum): boolean {
  return cmp(a, b) === 1;
}

export function gte(a: BigNum, b: BigNum): boolean {
  return cmp(a, b) >= 0;
}

export function lt(a: BigNum, b: BigNum): boolean {
  return cmp(a, b) === -1;
}

export function lte(a: BigNum, b: BigNum): boolean {
  return cmp(a, b) <= 0;
}

export function min(a: BigNum, b: BigNum): BigNum {
  return cmp(a, b) <= 0 ? a : b;
}

export function max(a: BigNum, b: BigNum): BigNum {
  return cmp(a, b) >= 0 ? a : b;
}

export function clamp(x: BigNum, low: BigNum, high: BigNum): BigNum {
  return max(low, min(high, x));
}

export function add(a: BigNum, b: BigNum): BigNum {
  if (a.m === 0) return b;
  if (b.m === 0) return a;

  const expDiff = a.e - b.e;
  if (expDiff > MAX_EXPONENT_DIFF) return a;
  if (expDiff < -MAX_EXPONENT_DIFF) return b;

  if (expDiff >= 0) {
    const sum = a.m + b.m * Math.pow(10, -expDiff);
    return Math.abs(sum) < 1e-13 ? ZERO : fromMantissaExp(sum, a.e);
  } else {
    const sum = b.m + a.m * Math.pow(10, expDiff);
    return Math.abs(sum) < 1e-13 ? ZERO : fromMantissaExp(sum, b.e);
  }
}

export function sub(a: BigNum, b: BigNum): BigNum {
  return add(a, neg(b));
}

export function mul(a: BigNum, b: BigNum | number): BigNum {
  const rhs = typeof b === 'number' ? bn(b) : b;
  if (a.m === 0 || rhs.m === 0) return ZERO;
  return fromMantissaExp(a.m * rhs.m, a.e + rhs.e);
}

export function div(a: BigNum, b: BigNum | number): BigNum {
  const rhs = typeof b === 'number' ? bn(b) : b;
  if (rhs.m === 0) {
    throw new RangeError('BigNum division by zero');
  }
  if (a.m === 0) return ZERO;
  return fromMantissaExp(a.m / rhs.m, a.e - rhs.e);
}

/**
 * Computes base-10 logarithm of a positive BigNum without overflow.
 */
export function log10(x: BigNum): number {
  if (x.m === 0) return -Infinity;
  if (x.m < 0) {
    throw new RangeError('log10 is undefined for negative BigNum');
  }
  return x.e + Math.log10(x.m);
}

/**
 * Constructs `10^logVal` directly without IEEE-754 overflow.
 */
export function fromLog10(logVal: number): BigNum {
  if (!Number.isFinite(logVal)) {
    throw new RangeError(`fromLog10 requires a finite number (got ${logVal})`);
  }
  const e = Math.floor(logVal);
  const m = Math.pow(10, logVal - e);
  return fromMantissaExp(m, e);
}

/**
 * Raises a non-negative BigNum to any finite real exponent using log-space math.
 */
export function pow(base: BigNum, exponent: number): BigNum {
  if (!Number.isFinite(exponent)) {
    throw new RangeError(`pow requires a finite exponent (got ${exponent})`);
  }
  if (exponent === 0) return ONE;
  if (base.m === 0) {
    if (exponent < 0) throw new RangeError('Cannot raise zero to a negative power');
    return ZERO;
  }
  if (base.m < 0) {
    if (!Number.isInteger(exponent)) {
      throw new RangeError('Cannot raise negative BigNum to a non-integer power');
    }
    const magnitude = fromLog10(log10(abs(base)) * exponent);
    return Math.abs(exponent) % 2 === 1 ? neg(magnitude) : magnitude;
  }
  return fromLog10(log10(base) * exponent);
}

export function sqrt(x: BigNum): BigNum {
  if (x.m < 0) {
    throw new RangeError('Cannot take square root of negative BigNum');
  }
  if (x.m === 0) return ZERO;
  return pow(x, 0.5);
}

/**
 * Converts a BigNum to a standard JS number (clamped to `±Number.MAX_VALUE` if beyond IEEE-754 range).
 */
export function toNumber(x: BigNum): number {
  if (x.m === 0) return 0;
  if (x.e > 308) return x.m > 0 ? Number.MAX_VALUE : -Number.MAX_VALUE;
  if (x.e < -324) return 0;
  return x.m * Math.pow(10, x.e);
}

/**
 * Computes `a / b` as a standard JS number safely (returns `Infinity` if gap > 300 orders of magnitude).
 */
export function ratio(a: BigNum, b: BigNum): number {
  if (b.m === 0) {
    if (a.m === 0) return 1;
    return a.m > 0 ? Infinity : -Infinity;
  }
  if (a.m === 0) return 0;
  const expDiff = a.e - b.e;
  if (expDiff > 300) return a.m * b.m > 0 ? Infinity : -Infinity;
  if (expDiff < -300) return 0;
  return (a.m / b.m) * Math.pow(10, expDiff);
}

const SHORT_SUFFIXES = [
  '',
  'K',
  'M',
  'B',
  'T',
  'Qa',
  'Qi',
  'Sx',
  'Sp',
  'Oc',
  'No',
  'Dc',
] as const;

/**
 * Formats a BigNum for readable UI display:
 * - `< 1,000`: standard integer/decimal (e.g. `420`, `12.5`)
 * - `10^3 .. 10^35`: short suffixes (`1.25K`, `4.50M`, `9.80B`, `3.10T`, `1.20Qa`, ...)
 * - `>= 10^36`: clean scientific notation (`4.25e67`)
 */
export function formatBigNum(x: BigNum, decimals = 2): string {
  if (x.m === 0) return '0';

  const sign = x.m < 0 ? '-' : '';
  const absX = abs(x);

  if (absX.e < 0) {
    if (absX.e >= -3) {
      return `${sign}${toNumber(absX).toFixed(decimals)}`;
    }
    return `${sign}${absX.m.toFixed(decimals)}e${absX.e}`;
  }

  if (absX.e < 3) {
    const val = toNumber(absX);
    if (Number.isInteger(val) || Math.abs(val - Math.round(val)) < 1e-9) {
      return `${sign}${Math.round(val)}`;
    }
    return `${sign}${val.toFixed(Math.min(decimals, 2))}`;
  }

  const tier = Math.floor(absX.e / 3);
  if (tier < SHORT_SUFFIXES.length) {
    const scaled = absX.m * Math.pow(10, absX.e - tier * 3);
    const suffix = SHORT_SUFFIXES[tier] ?? '';
    return `${sign}${scaled.toFixed(decimals)}${suffix}`;
  }

  return `${sign}${absX.m.toFixed(decimals)}e${absX.e}`;
}

// ---------------------------------------------------------------------------
// Qi / Aether Scaling Metrics & Combat Power Helpers
// ---------------------------------------------------------------------------

/**
 * Exploit-proof Log-Power Index (`log10(BP)`, clamped `>= 0`).
 * Used by the Raid Director and Dynasty Patriarch calculations.
 */
export function logPowerIndex(bp: BigNum): number {
  if (bp.m <= 0) return 0;
  return Math.max(0, log10(bp));
}

/**
 * Computes compound Qi / Aether accumulation rate from a base rate and scalar multipliers
 * (e.g. Aether Root, Leyline Harmony, Tome Mastery, World Aether Cycle).
 */
export function computeQiRate(baseRate: BigNum, multipliers: readonly number[]): BigNum {
  let result = baseRate;
  for (const mult of multipliers) {
    if (!Number.isFinite(mult) || mult < 0) {
      throw new RangeError(`Invalid Qi multiplier: ${mult}`);
    }
    if (mult === 0) return ZERO;
    result = mul(result, mult);
  }
  return result;
}

/**
 * Computes analytical Qi / Aether gained over `durationYears` at a given yearly rate.
 */
export function accumulateQi(current: BigNum, ratePerYear: BigNum, durationYears: number): BigNum {
  if (!Number.isFinite(durationYears) || durationYears < 0) {
    throw new RangeError(`Duration must be a finite non-negative number (got ${durationYears})`);
  }
  if (durationYears === 0 || isZero(ratePerYear)) return current;
  return add(current, mul(ratePerYear, durationYears));
}

/**
 * Returns a clamped `[0, 1]` progress fraction for Qi / Aether breakthrough bars
 * that remains numerically stable even at `1e1000`.
 */
export function progressRatio(current: BigNum, required: BigNum): number {
  if (required.m <= 0) return 1;
  if (current.m <= 0) return 0;
  const r = ratio(current, required);
  if (!Number.isFinite(r) || r >= 1) return 1;
  return Math.max(0, r);
}

/**
 * Produces a human-readable Relative Power Badge comparing two combatants or forces,
 * combining exact `BigNum` power ratio with Major Realm suppression.
 */
export function relativePowerBadge(
  selfBp: BigNum,
  targetBp: BigNum,
  selfRealm?: number,
  targetRealm?: number,
): RelativePowerBadge {
  const realmSuppression =
    selfRealm !== undefined && targetRealm !== undefined ? selfRealm - targetRealm : 0;

  const selfLog = logPowerIndex(selfBp);
  const targetLog = logPowerIndex(targetBp);
  const logGap = selfLog - targetLog;
  const r = ratio(selfBp, targetBp);

  let tier: PowerComparisonTier;
  let label: string;

  if (r >= 10) {
    tier = 'overwhelming';
    label = r >= 1000 ? `10^${Math.round(logGap)}× Overwhelming` : `${r.toFixed(1)}× Overwhelming`;
  } else if (r >= 1.2) {
    tier = 'stronger';
    label = `${r.toFixed(1)}× Stronger`;
  } else if (r >= 0.83) {
    tier = 'even';
    label = 'Even Match';
  } else if (r > 0.1) {
    tier = 'weaker';
    const inv = 1 / r;
    label = `${inv.toFixed(1)}× Weaker`;
  } else {
    tier = 'hopeless';
    const invLog = Math.max(1, Math.round(-logGap));
    label = invLog >= 3 ? `10^${invLog}× Outmatched` : '10×+ Outmatched';
  }

  if (realmSuppression !== 0) {
    const sign = realmSuppression > 0 ? '+' : '';
    label = `${label} · Realm ${sign}${realmSuppression}`;
  }

  return {
    label,
    ratio: r,
    logGap,
    realmSuppression,
    tier,
  };
}
