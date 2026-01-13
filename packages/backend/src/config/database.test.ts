import { connectMongoDB, disconnectMongoDB } from './database';

// Mock mongoose to avoid actual database connections in tests
jest.mock('mongoose', () => ({
  connect: jest.fn().mockResolvedValue({}),
  disconnect: jest.fn().mockResolvedValue({}),
  connection: {
    readyState: 1,
    on: jest.fn(),
  },
}));

describe('Database Configuration', () => {
  it('should have connectMongoDB function', () => {
    expect(typeof connectMongoDB).toBe('function');
  });

  it('should have disconnectMongoDB function', () => {
    expect(typeof disconnectMongoDB).toBe('function');
  });
});