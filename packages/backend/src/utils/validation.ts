// Simple validation utilities for testing property-based testing setup

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function sanitizeString(input: string): string {
  return input.trim().toLowerCase();
}

export function isPositiveNumber(num: number): boolean {
  return typeof num === 'number' && num > 0 && !isNaN(num);
}