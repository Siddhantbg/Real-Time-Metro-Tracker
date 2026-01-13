/**
 * MongoDB schema for SignalCluster collection
 */

import mongoose, { Schema, Document } from 'mongoose';
import { SignalCluster } from '../types';

export interface SignalClusterDocument extends SignalCluster, Document {}

const SignalClusterSchema = new Schema<SignalClusterDocument>({
  clusterId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  routeId: {
    type: String,
    required: true,
    index: true
  },
  timeWindow: {
    start: {
      type: Date,
      required: true,
      index: true
    },
    end: {
      type: Date,
      required: true,
      index: true
    }
  },
  signalCount: {
    type: Number,
    required: true,
    min: 1
  },
  aggregatedData: {
    averageAcceleration: {
      x: {
        type: Number,
        required: true
      },
      y: {
        type: Number,
        required: true
      },
      z: {
        type: Number,
        required: true
      }
    },
    dominantCellTowers: [{
      type: String,
      required: true
    }],
    commonWifiNetworks: [{
      type: String,
      required: true
    }],
    approximatePosition: {
      latitude: {
        type: Number,
        min: -90,
        max: 90
      },
      longitude: {
        type: Number,
        min: -180,
        max: 180
      },
      radius: {
        type: Number,
        min: 0,
        max: 10000
      }
    }
  },
  inferredSegment: {
    type: String,
    index: true
  },
  confidence: {
    type: Number,
    required: true,
    min: 0,
    max: 1
  }
}, {
  timestamps: true,
  collection: 'signal_clusters'
});

// Compound indexes for efficient clustering queries
SignalClusterSchema.index({ routeId: 1, 'timeWindow.start': 1 });
SignalClusterSchema.index({ routeId: 1, 'timeWindow.end': 1 });
SignalClusterSchema.index({ routeId: 1, inferredSegment: 1, 'timeWindow.start': -1 });

// Index for confidence-based queries
SignalClusterSchema.index({ confidence: -1 });

// Geospatial index for approximate position
SignalClusterSchema.index({ 
  'aggregatedData.approximatePosition.latitude': 1, 
  'aggregatedData.approximatePosition.longitude': 1 
});

// TTL index for automatic cleanup (24 hours)
SignalClusterSchema.index({ 'timeWindow.end': 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export const SignalClusterModel = mongoose.model<SignalClusterDocument>('SignalCluster', SignalClusterSchema);