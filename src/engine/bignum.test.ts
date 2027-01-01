import { describe, expect, it } from 'vitest';
import {
  ONE,
  ZERO,
  accumulateQi,
  add,
  bn,
  cmp,
  computeQiRate,
  div,
  eq,
  formatBigNum,
  fromLog10,
  fromMantissaExp,
  gt,
  log10,
  logPowerIndex,
  mul,
  parseBigNum,
  pow,
  progressRatio,
  relativePowerBadge,
  serializeBigNum,
  sqrt,
  sub,
} from './bignum.ts';

describe('bignum.ts — normalized Qi/Aether scaling math', () => {
  it('normalizes mantissa into [1, 10) and canonical zero', () => {
    expect(fromMantissaExp(0, 42)).toEqual(ZERO);
    expect(bn(4250)).toEqual({ m: 4.25, e: 3 });
    expect(fromMantissaExp(0.05, 5)).toEqual({ m: 5, e: 3 });
    expect(fromMantissaExp(-250, 10)).toEqual({ m: -2.5, e: 12 });
  });

  it('rejects NaN and Infinity strictly', () => {
    expect(() => bn(Number.NaN)).toThrow(RangeError);
    expect(() => bn(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => div(ONE, ZERO)).toThrow(RangeError);
    expect(() => parseBigNum('not-a-number')).toThrow(RangeError);
  });

  it('performs overflow-proof arithmetic beyond IEEE-754 1e308', () => {
    const a = fromMantissaExp(4.25, 500);
    const b = fromMantissaExp(2, 500);

    expect(serializeBigNum(add(a, b))).toBe('6.25e500');
    expect(serializeBigNum(sub(a, b))).toBe('2.25e500');
    expect(serializeBigNum(mul(a, b))).toBe('8.5e1000');
    expect(serializeBigNum(div(a, b))).toBe('2.125');

    const huge = pow(bn(10), 2500);
    expect(huge.e).toBe(2500);
    expect(huge.m).toBeCloseTo(1, 10);
    expect(sqrt(pow(bn(9), 1000)).e).toBeGreaterThan(400);
  });

  it('round-trips canonical serialization and formats human-readable suffixes', () => {
    const val = fromMantissaExp(4.25, 67);
    expect(serializeBigNum(val)).toBe('4.25e67');
    expect(eq(parseBigNum(serializeBigNum(val)), val)).toBe(true);

    expect(formatBigNum(ZERO)).toBe('0');
    expect(formatBigNum(bn(420))).toBe('420');
    expect(formatBigNum(bn(12500))).toBe('12.50K');
    expect(formatBigNum(fromMantissaExp(4.5, 6))).toBe('4.50M');
    expect(formatBigNum(val)).toBe('4.25e67');
  });

  it('computes Qi scaling rates, progress bars, and relative power badges', () => {
    const rate = computeQiRate(bn(1000), [1.5, 2, 1.25]);
    expect(eq(rate, bn(3750))).toBe(true);

    const gained = accumulateQi(bn(250), rate, 10);
    expect(eq(gained, bn(37750))).toBe(true);

    const req = fromLog10(500);
    const half = mul(req, 0.5);
    expect(progressRatio(half, req)).toBeCloseTo(0.5, 6);
    expect(progressRatio(mul(req, 2), req)).toBe(1);

    expect(logPowerIndex(fromLog10(120))).toBeCloseTo(120, 6);
    expect(log10(fromLog10(120))).toBeCloseTo(120, 6);

    const badge = relativePowerBadge(bn(1800), bn(1000), 12, 10);
    expect(badge.tier).toBe('stronger');
    expect(badge.realmSuppression).toBe(2);
    expect(badge.label).toContain('1.8× Stronger');
    expect(badge.label).toContain('Realm +2');

    expect(cmp(bn(10), bn(20))).toBe(-1);
    expect(gt(fromMantissaExp(1, 900), fromMantissaExp(9.9, 899))).toBe(true);
  });
});
