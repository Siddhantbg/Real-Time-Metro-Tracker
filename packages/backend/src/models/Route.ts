/**
 * MongoDB schema for Route collection
 */

import mongoose, { Schema, Document } from 'mongoose';
import { Route } from '../types';

export interface RouteDocument extends Route, Document {}

const RouteSchema = new Schema<RouteDocument>({
  routeId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: true
  },
  city: {
    type: String,
    required: true,
    index: true
  },
  color: {
    type: String,
    required: true,
    match: /^#[0-9A-Fa-f]{6}$/
  },
  stations: [{
    stationId: {
      type: String,
      required: true,
      index: true
    },
    name: {
      type: String,
      required: true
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
      }
    },
    order: {
      type: Number,
      required: true,
      min: 0
    }
  }],
  segments: [{
    segmentId: {
      type: String,
      required: true,
      index: true
    },
    fromStation: {
      type: String,
      required: true
    },
    toStation: {
      type: String,
      required: true
    },
    distance: {
      type: Number,
      required: true,
      min: 0,
      max: 100000
    },
    averageTravelTime: {
      type: Number,
      required: true,
      min: 0,
      max: 7200
    },
    cellTowerSequence: [{
      type: String
    }]
  }]
}, {
  timestamps: true,
  collection: 'routes'
});

// Indexes for efficient route queries
RouteSchema.index({ city: 1 });
RouteSchema.index({ 'stations.stationId': 1 });
RouteSchema.index({ 'segments.segmentId': 1 });

// Geospatial indexes for station positions
RouteSchema.index({ 'stations.position.latitude': 1, 'stations.position.longitude': 1 });

export const RouteModel = mongoose.model<RouteDocument>('Route', RouteSchema);