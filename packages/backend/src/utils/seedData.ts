import { RouteModel } from '../models';
import { Route } from '../types';

// Sample route data for major Indian metro cities
const sampleRoutes: Route[] = [
  // Delhi Metro - Blue Line (partial)
  {
    routeId: 'delhi-blue-line',
    name: 'Blue Line',
    city: 'Delhi',
    color: '#0066CC',
    stations: [
      {
        stationId: 'rajouri-garden',
        name: 'Rajouri Garden',
        position: { latitude: 28.6460, longitude: 77.1200 },
        order: 0
      },
      {
        stationId: 'ramesh-nagar',
        name: 'Ramesh Nagar',
        position: { latitude: 28.6420, longitude: 77.1150 },
        order: 1
      },
      {
        stationId: 'moti-nagar',
        name: 'Moti Nagar',
        position: { latitude: 28.6380, longitude: 77.1100 },
        order: 2
      },
      {
        stationId: 'kirti-nagar',
        name: 'Kirti Nagar',
        position: { latitude: 28.6340, longitude: 77.1050 },
        order: 3
      },
      {
        stationId: 'shadipur',
        name: 'Shadipur',
        position: { latitude: 28.6300, longitude: 77.1000 },
        order: 4
      }
    ],
    segments: [
      {
        segmentId: 'rajouri-ramesh',
        fromStation: 'rajouri-garden',
        toStation: 'ramesh-nagar',
        distance: 800,
        averageTravelTime: 120,
        cellTowerSequence: ['tower-rg-1', 'tower-rn-1']
      },
      {
        segmentId: 'ramesh-moti',
        fromStation: 'ramesh-nagar',
        toStation: 'moti-nagar',
        distance: 900,
        averageTravelTime: 135,
        cellTowerSequence: ['tower-rn-1', 'tower-mn-1']
      },
      {
        segmentId: 'moti-kirti',
        fromStation: 'moti-nagar',
        toStation: 'kirti-nagar',
        distance: 750,
        averageTravelTime: 110,
        cellTowerSequence: ['tower-mn-1', 'tower-kn-1']
      },
      {
        segmentId: 'kirti-shadipur',
        fromStation: 'kirti-nagar',
        toStation: 'shadipur',
        distance: 850,
        averageTravelTime: 125,
        cellTowerSequence: ['tower-kn-1', 'tower-sp-1']
      }
    ]
  },
  
  // Chennai Metro - Blue Line (partial)
  {
    routeId: 'chennai-blue-line',
    name: 'Blue Line',
    city: 'Chennai',
    color: '#0080FF',
    stations: [
      {
        stationId: 'airport',
        name: 'Airport',
        position: { latitude: 12.9900, longitude: 80.1693 },
        order: 0
      },
      {
        stationId: 'meenambakkam',
        name: 'Meenambakkam',
        position: { latitude: 12.9850, longitude: 80.1650 },
        order: 1
      },
      {
        stationId: 'nanganallur-road',
        name: 'Nanganallur Road',
        position: { latitude: 12.9800, longitude: 80.1600 },
        order: 2
      },
      {
        stationId: 'alandur',
        name: 'Alandur',
        position: { latitude: 12.9750, longitude: 80.1550 },
        order: 3
      }
    ],
    segments: [
      {
        segmentId: 'airport-meenambakkam',
        fromStation: 'airport',
        toStation: 'meenambakkam',
        distance: 1200,
        averageTravelTime: 180,
        cellTowerSequence: ['tower-ap-1', 'tower-mb-1']
      },
      {
        segmentId: 'meenambakkam-nanganallur',
        fromStation: 'meenambakkam',
        toStation: 'nanganallur-road',
        distance: 1100,
        averageTravelTime: 165,
        cellTowerSequence: ['tower-mb-1', 'tower-nr-1']
      },
      {
        segmentId: 'nanganallur-alandur',
        fromStation: 'nanganallur-road',
        toStation: 'alandur',
        distance: 1000,
        averageTravelTime: 150,
        cellTowerSequence: ['tower-nr-1', 'tower-al-1']
      }
    ]
  },

  // Bangalore Metro - Purple Line (partial)
  {
    routeId: 'bangalore-purple-line',
    name: 'Purple Line',
    city: 'Bangalore',
    color: '#800080',
    stations: [
      {
        stationId: 'mysore-road',
        name: 'Mysore Road',
        position: { latitude: 12.9540, longitude: 77.5500 },
        order: 0
      },
      {
        stationId: 'deepanjali-nagar',
        name: 'Deepanjali Nagar',
        position: { latitude: 12.9580, longitude: 77.5550 },
        order: 1
      },
      {
        stationId: 'attiguppe',
        name: 'Attiguppe',
        position: { latitude: 12.9620, longitude: 77.5600 },
        order: 2
      },
      {
        stationId: 'vijayanagar',
        name: 'Vijayanagar',
        position: { latitude: 12.9660, longitude: 77.5650 },
        order: 3
      }
    ],
    segments: [
      {
        segmentId: 'mysore-deepanjali',
        fromStation: 'mysore-road',
        toStation: 'deepanjali-nagar',
        distance: 950,
        averageTravelTime: 140,
        cellTowerSequence: ['tower-mr-1', 'tower-dn-1']
      },
      {
        segmentId: 'deepanjali-attiguppe',
        fromStation: 'deepanjali-nagar',
        toStation: 'attiguppe',
        distance: 850,
        averageTravelTime: 125,
        cellTowerSequence: ['tower-dn-1', 'tower-at-1']
      },
      {
        segmentId: 'attiguppe-vijayanagar',
        fromStation: 'attiguppe',
        toStation: 'vijayanagar',
        distance: 900,
        averageTravelTime: 135,
        cellTowerSequence: ['tower-at-1', 'tower-vn-1']
      }
    ]
  },

  // Mumbai Metro - Line 1 (partial)
  {
    routeId: 'mumbai-line-1',
    name: 'Line 1',
    city: 'Mumbai',
    color: '#FF6600',
    stations: [
      {
        stationId: 'versova',
        name: 'Versova',
        position: { latitude: 19.1310, longitude: 72.8110 },
        order: 0
      },
      {
        stationId: 'dn-nagar',
        name: 'D.N. Nagar',
        position: { latitude: 19.1280, longitude: 72.8150 },
        order: 1
      },
      {
        stationId: 'azad-nagar',
        name: 'Azad Nagar',
        position: { latitude: 19.1250, longitude: 72.8190 },
        order: 2
      },
      {
        stationId: 'andheri',
        name: 'Andheri',
        position: { latitude: 19.1220, longitude: 72.8230 },
        order: 3
      }
    ],
    segments: [
      {
        segmentId: 'versova-dn-nagar',
        fromStation: 'versova',
        toStation: 'dn-nagar',
        distance: 1100,
        averageTravelTime: 165,
        cellTowerSequence: ['tower-vs-1', 'tower-dn-1']
      },
      {
        segmentId: 'dn-nagar-azad-nagar',
        fromStation: 'dn-nagar',
        toStation: 'azad-nagar',
        distance: 1000,
        averageTravelTime: 150,
        cellTowerSequence: ['tower-dn-1', 'tower-an-1']
      },
      {
        segmentId: 'azad-nagar-andheri',
        fromStation: 'azad-nagar',
        toStation: 'andheri',
        distance: 950,
        averageTravelTime: 140,
        cellTowerSequence: ['tower-an-1', 'tower-ad-1']
      }
    ]
  },

  // Hyderabad Metro - Blue Line (partial)
  {
    routeId: 'hyderabad-blue-line',
    name: 'Blue Line',
    city: 'Hyderabad',
    color: '#0066FF',
    stations: [
      {
        stationId: 'miyapur',
        name: 'Miyapur',
        position: { latitude: 17.4950, longitude: 78.3580 },
        order: 0
      },
      {
        stationId: 'jntu-college',
        name: 'JNTU College',
        position: { latitude: 17.4920, longitude: 78.3620 },
        order: 1
      },
      {
        stationId: 'kphb-colony',
        name: 'KPHB Colony',
        position: { latitude: 17.4890, longitude: 78.3660 },
        order: 2
      },
      {
        stationId: 'kukatpally',
        name: 'Kukatpally',
        position: { latitude: 17.4860, longitude: 78.3700 },
        order: 3
      }
    ],
    segments: [
      {
        segmentId: 'miyapur-jntu',
        fromStation: 'miyapur',
        toStation: 'jntu-college',
        distance: 1200,
        averageTravelTime: 180,
        cellTowerSequence: ['tower-mp-1', 'tower-jn-1']
      },
      {
        segmentId: 'jntu-kphb',
        fromStation: 'jntu-college',
        toStation: 'kphb-colony',
        distance: 1100,
        averageTravelTime: 165,
        cellTowerSequence: ['tower-jn-1', 'tower-kp-1']
      },
      {
        segmentId: 'kphb-kukatpally',
        fromStation: 'kphb-colony',
        toStation: 'kukatpally',
        distance: 1000,
        averageTravelTime: 150,
        cellTowerSequence: ['tower-kp-1', 'tower-ku-1']
      }
    ]
  }
];

export async function seedRoutes(): Promise<void> {
  try {
    console.log('Seeding route data...');
    
    // Clear existing routes (optional - comment out in production)
    // await RouteModel.deleteMany({});
    
    // Insert sample routes, avoiding duplicates
    for (const route of sampleRoutes) {
      const existingRoute = await RouteModel.findOne({ routeId: route.routeId });
      if (!existingRoute) {
        await RouteModel.create(route);
        console.log(`Created route: ${route.name} (${route.city})`);
      } else {
        console.log(`Route already exists: ${route.name} (${route.city})`);
      }
    }
    
    console.log('Route seeding completed');
  } catch (error) {
    console.error('Error seeding routes:', error);
    throw error;
  }
}

export { sampleRoutes };