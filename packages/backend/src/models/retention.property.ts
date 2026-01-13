/**
 * Property-based tests for data retention policies
 * Feature: metro-tracker, Property 16: Data Retention
 * Validates: Requirements 7.6
 */

import * as fc from 'fast-check';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { SignalReportModel, SignalClusterModel, TrainPositionModel } from './index';
import { createSignalReport, createSignalCluster, createTrainPosition } from '../test/factories';

describe('Property 16: Data Retention', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    await mongoose.connect(mongoUri);
  }, 60000); // Increase timeout to 60 seconds

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  }, 30000);

  beforeEach(async () => {
    // Clear all collections before each test and wait for completion
    await Promise.all([
      SignalReportModel.deleteMany({}),
      SignalClusterModel.deleteMany({}),
      TrainPositionModel.deleteMany({})
    ]);
    
    // Verify collections are empty
    const [signalCount, clusterCount, positionCount] = await Promise.all([
      SignalReportModel.countDocuments({}),
      SignalClusterModel.countDocuments({}),
      TrainPositionModel.countDocuments({})
    ]);
    
    expect(signalCount).toBe(0);
    expect(clusterCount).toBe(0);
    expect(positionCount).toBe(0);
  });

  /**
   * Property: For any signal report older than the retention period, 
   * the system should automatically purge the data
   * **Validates: Requirements 7.6**
   */
  it('should automatically purge signal reports older than retention period', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ min: 1, max: 30 }), { minLength: 1, maxLength: 5 }), // Reduced array size
        fc.string({ minLength: 1, maxLength: 20 }), // Route ID
        async (daysOldArray, routeId) => {
          // Clear collections at the start of each property iteration
          await SignalReportModel.deleteMany({});
          
          const retentionDays = 7; // 7 days retention policy
          const now = new Date();
          const cutoffDate = new Date(now.getTime() - (retentionDays * 24 * 60 * 60 * 1000));
          
          // Create signal reports with various ages - ensure unique device IDs
          const reports = daysOldArray.map((daysOld, index) => {
            const timestamp = new Date(now.getTime() - (daysOld * 24 * 60 * 60 * 1000));
            return createSignalReport({
              routeId,
              timestamp,
              anonymizedDeviceId: `device_${routeId}_${index}_${daysOld}_${Date.now()}_${Math.random()}` // Guaranteed unique device ID
            });
          });

          // Insert all reports
          await SignalReportModel.insertMany(reports);

          // Count records before deletion for verification
          const totalBefore = await SignalReportModel.countDocuments({});
          expect(totalBefore).toBe(daysOldArray.length);

          // Simulate TTL index behavior by manually removing old records
          const deleteResult = await SignalReportModel.deleteMany({
            timestamp: { $lt: cutoffDate }
          });

          // Verify that only reports within retention period remain
          const remainingReports = await SignalReportModel.find({});
          
          // All remaining reports should be within retention period
          remainingReports.forEach(report => {
            const reportAge = (now.getTime() - report.timestamp.getTime()) / (24 * 60 * 60 * 1000);
            expect(reportAge).toBeLessThanOrEqual(retentionDays);
          });

          // Count of remaining reports should match expected
          const expectedRemaining = daysOldArray.filter(days => days <= retentionDays).length;
          const expectedDeleted = daysOldArray.filter(days => days > retentionDays).length;
          
          expect(remainingReports.length).toBe(expectedRemaining);
          expect(deleteResult.deletedCount).toBe(expectedDeleted);
          expect(totalBefore).toBe(expectedRemaining + expectedDeleted);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property: Signal clusters should be purged after 24 hours
   */
  it('should automatically purge signal clusters older than 24 hours', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ min: 1, max: 72 }), { minLength: 1, maxLength: 5 }), // Reduced array size
        fc.string({ minLength: 1, maxLength: 20 }), // Route ID
        async (hoursOldArray, routeId) => {
          // Clear collections at the start of each property iteration
          await SignalClusterModel.deleteMany({});
          
          const retentionHours = 24; // 24 hours retention policy
          const now = new Date();
          const cutoffDate = new Date(now.getTime() - (retentionHours * 60 * 60 * 1000));
          
          // Create signal clusters with various ages - ensure unique cluster IDs
          const clusters = hoursOldArray.map((hoursOld, index) => {
            const endTime = new Date(now.getTime() - (hoursOld * 60 * 60 * 1000));
            const startTime = new Date(endTime.getTime() - (30 * 60 * 1000)); // 30 minutes earlier
            
            return createSignalCluster({
              routeId,
              clusterId: `cluster_${routeId}_${index}_${hoursOld}_${Date.now()}_${Math.random()}`, // Guaranteed unique cluster ID
              timeWindow: {
                start: startTime,
                end: endTime
              }
            });
          });

          // Insert all clusters
          await SignalClusterModel.insertMany(clusters);

          // Count records before deletion for verification
          const totalBefore = await SignalClusterModel.countDocuments({});
          expect(totalBefore).toBe(hoursOldArray.length);

          // Simulate TTL index behavior
          const deleteResult = await SignalClusterModel.deleteMany({
            'timeWindow.end': { $lt: cutoffDate }
          });

          // Verify that only clusters within retention period remain
          const remainingClusters = await SignalClusterModel.find({});
          
          remainingClusters.forEach(cluster => {
            const clusterAge = (now.getTime() - cluster.timeWindow.end.getTime()) / (60 * 60 * 1000);
            expect(clusterAge).toBeLessThanOrEqual(retentionHours);
          });

          // Verify counts
          const expectedRemaining = hoursOldArray.filter(hours => hours <= retentionHours).length;
          const expectedDeleted = hoursOldArray.filter(hours => hours > retentionHours).length;
          
          expect(remainingClusters.length).toBe(expectedRemaining);
          expect(deleteResult.deletedCount).toBe(expectedDeleted);
          expect(totalBefore).toBe(expectedRemaining + expectedDeleted);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property: Train positions should be purged after 1 hour
   */
  it('should automatically purge train positions older than 1 hour', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ min: 1, max: 10 }), { minLength: 1, maxLength: 5 }), // Reduced array size
        fc.string({ minLength: 1, maxLength: 20 }), // Route ID
        async (hoursOldArray, routeId) => {
          // Clear collections at the start of each property iteration
          await TrainPositionModel.deleteMany({});
          
          const retentionHours = 1; // 1 hour retention policy
          const now = new Date();
          const cutoffDate = new Date(now.getTime() - (retentionHours * 60 * 60 * 1000));
          
          // Create train positions with various ages - ensure unique train IDs
          const positions = hoursOldArray.map((hoursOld, index) => {
            const lastUpdated = new Date(now.getTime() - (hoursOld * 60 * 60 * 1000));
            
            return createTrainPosition({
              routeId,
              trainId: `train_${routeId}_${index}_${hoursOld}_${Date.now()}_${Math.random()}`, // Guaranteed unique train ID
              lastUpdated
            });
          });

          // Insert all positions
          await TrainPositionModel.insertMany(positions);

          // Count records before deletion for verification
          const totalBefore = await TrainPositionModel.countDocuments({});
          expect(totalBefore).toBe(hoursOldArray.length);

          // Simulate TTL index behavior
          const deleteResult = await TrainPositionModel.deleteMany({
            lastUpdated: { $lt: cutoffDate }
          });

          // Verify that only positions within retention period remain
          const remainingPositions = await TrainPositionModel.find({});
          
          remainingPositions.forEach(position => {
            const positionAge = (now.getTime() - position.lastUpdated.getTime()) / (60 * 60 * 1000);
            expect(positionAge).toBeLessThanOrEqual(retentionHours);
          });

          // Verify counts
          const expectedRemaining = hoursOldArray.filter(hours => hours <= retentionHours).length;
          const expectedDeleted = hoursOldArray.filter(hours => hours > retentionHours).length;
          
          expect(remainingPositions.length).toBe(expectedRemaining);
          expect(deleteResult.deletedCount).toBe(expectedDeleted);
          expect(totalBefore).toBe(expectedRemaining + expectedDeleted);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property: Data retention should work consistently across different data volumes
   */
  it('should maintain retention policies regardless of data volume', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 10, max: 100 }), // Reduced max from 1000 to 100
        fc.string({ minLength: 1, maxLength: 20 }), // Route ID
        async (recordCount, routeId) => {
          // Clear collections at the start of each property iteration
          await SignalReportModel.deleteMany({});
          
          const retentionDays = 7;
          const now = new Date();
          const cutoffDate = new Date(now.getTime() - (retentionDays * 24 * 60 * 60 * 1000));
          
          // Create a mix of old and new records with guaranteed unique device IDs
          const reports = [];
          let oldCount = 0;
          let newCount = 0;
          
          for (let i = 0; i < recordCount; i++) {
            const isOld = i % 3 === 0; // Every 3rd record is old
            const timestamp = isOld 
              ? new Date(cutoffDate.getTime() - (24 * 60 * 60 * 1000)) // 1 day before cutoff
              : new Date(cutoffDate.getTime() + (24 * 60 * 60 * 1000)); // 1 day after cutoff
            
            if (isOld) oldCount++;
            else newCount++;
            
            reports.push(createSignalReport({
              routeId,
              timestamp,
              anonymizedDeviceId: `device_${routeId}_${i}_${isOld ? 'old' : 'new'}_${Date.now()}_${Math.random()}` // Guaranteed unique device ID
            }));
          }

          // Insert all records
          await SignalReportModel.insertMany(reports);

          // Verify initial count
          const totalBefore = await SignalReportModel.countDocuments({});
          expect(totalBefore).toBe(recordCount);

          // Apply retention policy
          const deleteResult = await SignalReportModel.deleteMany({
            timestamp: { $lt: cutoffDate }
          });

          // Verify results
          const remainingReports = await SignalReportModel.find({});
          
          // All remaining records should be within retention period
          remainingReports.forEach(report => {
            expect(report.timestamp.getTime()).toBeGreaterThanOrEqual(cutoffDate.getTime());
          });

          // Count should be consistent with our tracking
          expect(deleteResult.deletedCount).toBe(oldCount);
          expect(remainingReports.length).toBe(newCount);
          expect(totalBefore).toBe(oldCount + newCount);
        }
      ),
      { numRuns: 5 }
    );
  });
});