// Basic test setup without database connections for now
// This will be expanded when we implement actual database functionality

beforeEach(() => {
  // Clear any mocks or test state
  jest.clearAllMocks();
});

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};