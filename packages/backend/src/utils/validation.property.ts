import * as fc from 'fast-check';
import { isValidEmail, sanitizeString, isPositiveNumber } from './validation';

describe('Validation Property Tests', () => {
  it('sanitizeString should always return lowercase trimmed string', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const result = sanitizeString(input);
        const expected = input.trim().toLowerCase();
        return result === expected;
      }),
      { numRuns: 50 }
    );
  });

  it('isPositiveNumber should return false for negative numbers', () => {
    fc.assert(
      fc.property(fc.integer({ max: 0 }), (num) => {
        return !isPositiveNumber(num);
      }),
      { numRuns: 50 }
    );
  });

  it('isPositiveNumber should return true for positive numbers', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1 }), (num) => {
        return isPositiveNumber(num);
      }),
      { numRuns: 50 }
    );
  });
});