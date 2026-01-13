import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { SignalReportModel } from '../models';
import { validateBody } from '../middleware/validation';
import { signalReportLimiter } from '../middleware/security';
import { SignalReportInputSchema } from '../validation/schemas';
import { ValidationError } from '../middleware/errorHandler';

const router = Router();

/**
 * Anonymize device identifier using a daily rotating hash
 * This ensures privacy while allowing signal clustering
 */
function anonymizeDeviceId(originalId: string, userAgent?: string): string {
  // Get current date as salt (rotates daily)
  const today = new Date().toISOString().split('T')[0];
  
  // Combine original ID with user agent for better uniqueness
  const combined = `${originalId}-${userAgent || 'unknown'}-${today}`;
  
  // Create SHA-256 hash
  return crypto.createHash('sha256').update(combined).digest('hex').substring(0, 16);
}

/**
 * Anonymize Wi-Fi SSID by hashing
 */
function anonymizeSSID(ssid: string): string {
  return crypto.createHash('sha256').update(ssid).digest('hex').substring(0, 12);
}

/**
 * Validate that the route exists (basic validation)
 */
async function validateRouteExists(routeId: string): Promise<boolean> {
  // For now, we'll do a simple format check
  // In a full implementation, we'd check against the routes collection
  return /^[a-z0-9-]+$/.test(routeId) && routeId.length > 3;
}

/**
 * POST /signal/report
 * Accept and store anonymized signal reports from mobile devices
 */
router.post('/report', 
  signalReportLimiter, // Apply strict rate limiting
  validateBody(SignalReportInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const signalData = req.body;
      const userAgent = req.get('User-Agent');
      const originalDeviceId = req.get('X-Device-ID') || 'anonymous';

      // Validate route exists
      const routeExists = await validateRouteExists(signalData.routeId);
      if (!routeExists) {
        throw new ValidationError(`Invalid route ID: ${signalData.routeId}`);
      }

      // Anonymize device identifier
      const anonymizedDeviceId = anonymizeDeviceId(originalDeviceId, userAgent);

      // Anonymize Wi-Fi data if present
      if (signalData.wifiData?.nearbyNetworks) {
        signalData.wifiData.nearbyNetworks = signalData.wifiData.nearbyNetworks.map((network: any) => ({
          ssidHash: anonymizeSSID(network.ssidHash), // Assume client already hashed, we re-hash for extra privacy
          signalStrength: network.signalStrength
        }));
      }

      // Add noise to GPS data for privacy (if present)
      if (signalData.gpsData) {
        // Add small random noise to GPS coordinates (±10 meters)
        const latNoise = (Math.random() - 0.5) * 0.0002; // ~10m at equator
        const lngNoise = (Math.random() - 0.5) * 0.0002;
        
        signalData.gpsData.latitude += latNoise;
        signalData.gpsData.longitude += lngNoise;
        
        // Reduce precision to protect privacy
        signalData.gpsData.latitude = Math.round(signalData.gpsData.latitude * 10000) / 10000;
        signalData.gpsData.longitude = Math.round(signalData.gpsData.longitude * 10000) / 10000;
      }

      // Create anonymized signal report
      const anonymizedReport = {
        ...signalData,
        anonymizedDeviceId,
        timestamp: new Date(signalData.timestamp)
      };

      // Store in database
      const savedReport = await SignalReportModel.create(anonymizedReport);

      // Return success response (without sensitive data)
      res.status(201).json({
        success: true,
        reportId: savedReport._id,
        timestamp: savedReport.timestamp,
        message: 'Signal report received and processed'
      });

    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /signal/stats/:routeId
 * Get basic statistics about signal reports for a route (for debugging/monitoring)
 */
router.get('/stats/:routeId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { routeId } = req.params;
    
    // Get recent signal report count (last hour)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    
    const stats = await SignalReportModel.aggregate([
      {
        $match: {
          routeId,
          timestamp: { $gte: oneHourAgo }
        }
      },
      {
        $group: {
          _id: null,
          totalReports: { $sum: 1 },
          uniqueDevices: { $addToSet: '$anonymizedDeviceId' },
          avgCellSignal: { $avg: '$cellTowerData.approximateSignalStrength' },
          gpsReports: {
            $sum: {
              $cond: [{ $ifNull: ['$gpsData', false] }, 1, 0]
            }
          },
          wifiReports: {
            $sum: {
              $cond: [{ $ifNull: ['$wifiData', false] }, 1, 0]
            }
          },
          accelerometerReports: {
            $sum: {
              $cond: [{ $ifNull: ['$accelerometerData', false] }, 1, 0]
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          totalReports: 1,
          uniqueDevices: { $size: '$uniqueDevices' },
          avgCellSignal: { $round: ['$avgCellSignal', 2] },
          gpsReports: 1,
          wifiReports: 1,
          accelerometerReports: 1
        }
      }
    ]);

    const result = stats[0] || {
      totalReports: 0,
      uniqueDevices: 0,
      avgCellSignal: null,
      gpsReports: 0,
      wifiReports: 0,
      accelerometerReports: 0
    };

    res.json({
      routeId,
      timeWindow: 'last_hour',
      stats: result
    });

  } catch (error) {
    next(error);
  }
});

export default router;