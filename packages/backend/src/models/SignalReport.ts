/**
 * MongoDB schema for SignalReport collection
 */

import mongoose, { Schema, Document } from 'mongoose';
import { SignalReport } from '../types';

export interface SignalReportDocument extends SignalReport, Document {}

const SignalReportSchema = new Schema<SignalReportDocument>({
  timestamp: {
    type: Date,
    required: true,
    index: true
  },
  routeId: {
    type: String,
    required: true,
    index: true
  },
  anonymizedDeviceId: {
    type: String,
    required: true,
    index: true
  },
  cellTowerData: {
    approximateSignalStrength: {
      type: Number,
      min: -120,
      max: 0
    },
    networkType: {
      type: String,
      enum: ['3G', '4G', '5G']
    }
  },
  wifiData: {
    nearbyNetworks: [{
      ssidHash: {
        type: String,
        required: true
      },
      signalStrength: {
        type: Number,
        min: -100,
        max: 0,
        required: true
      }
    }]
  },
  accelerometerData: {
    x: Number,
    y: Number,
    z: Number,
    magnitude: {
      type: Number,
      min: 0
    }
  },
  gpsData: {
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
    accuracy: {
      type: Number,
      min: 0,
      max: 10000
    }
  }
}, {
  timestamps: true,
  collection: 'signal_reports'
});

// Compound indexes for efficient signal clustering queries
SignalReportSchema.index({ routeId: 1, timestamp: 1 });
SignalReportSchema.index({ routeId: 1, timestamp: 1, anonymizedDeviceId: 1 });

// TTL index for automatic data retention (7 days)
SignalReportSchema.index({ timestamp: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

// Geospatial index for GPS data queries
SignalReportSchema.index({ 'gpsData.latitude': 1, 'gpsData.longitude': 1 });

export const SignalReportModel = mongoose.model<SignalReportDocument>('SignalReport', SignalReportSchema);