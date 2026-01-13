/**
 * MongoDB schema for TrainPosition collection
 */

import mongoose, { Schema, Document } from 'mongoose';
import { TrainPosition } from '../types';

export interface TrainPositionDocument extends TrainPosition, Document {}

const TrainPositionSchema = new Schema<TrainPositionDocument>({
  trainId: {
    type: String,
    required: true,
    index: true
  },
  routeId: {
    type: String,
    required: true,
    index: true
  },
  position: {
    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90
    },
    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180
    },
    segmentId: {
      type: String,
      required: true,
      index: true
    },
    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 1
    }
  },
  direction: {
    type: String,
    required: true,
    enum: ['northbound', 'southbound', 'eastbound', 'westbound']
  },
  nextStations: [{
    stationId: {
      type: String,
      required: true
    },
    eta: {
      type: Number,
      required: true,
      min: 0,
      max: 7200
    },
    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 1
    }
  }],
  lastUpdated: {
    type: Date,
    required: true,
    index: true
  },
  passengerLoad: {
    type: String,
    enum: ['low', 'medium', 'high']
  }
}, {
  timestamps: true,
  collection: 'train_positions'
});

// Compound indexes for efficient queries
TrainPositionSchema.index({ routeId: 1, lastUpdated: -1 });
TrainPositionSchema.index({ trainId: 1, lastUpdated: -1 });

// Geospatial index for position queries
TrainPositionSchema.index({ 'position.latitude': 1, 'position.longitude': 1 });

// TTL index for automatic cleanup of old positions (1 hour)
TrainPositionSchema.index({ lastUpdated: 1 }, { expireAfterSeconds: 60 * 60 });

export const TrainPositionModel = mongoose.model<TrainPositionDocument>('TrainPosition', TrainPositionSchema);