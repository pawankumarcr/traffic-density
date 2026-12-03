/**
 * Realistic Traffic Sample Data for Initial UI Development & Previews
 * Fully separable from actual YOLO11 backend live outputs.
 */

export const SAMPLE_VEHICLES_SUMMARY = {
  totalVehicles: 248,
  twoWheelers: 94,
  threeWheelers: 38,
  carsVansJeeps: 89,
  buses: 18,
  otherVehicles: 9,
  currentDensity: 'Moderate', // 'Low' | 'Moderate' | 'High'
  densityOccupancyPercent: 54.2,
  avgSpeedKmh: 34.5,
  processingFPS: 28.4,
  processedFrames: 1420,
  totalFrames: 1800,
  elapsedTime: '00:52',
  status: 'Completed', // Idle | Processing | Paused | Completed | Failed
};

export const SAMPLE_TIME_SERIES = [
  { time: '00:00', total: 12, twoWheelers: 4, threeWheelers: 2, cars: 5, buses: 1, density: 18, status: 'Low', speed: 45 },
  { time: '00:10', total: 24, twoWheelers: 9, threeWheelers: 3, cars: 9, buses: 2, density: 25, status: 'Low', speed: 42 },
  { time: '00:20', total: 42, twoWheelers: 16, threeWheelers: 6, cars: 15, buses: 3, density: 38, status: 'Moderate', speed: 38 },
  { time: '00:30', total: 68, twoWheelers: 25, threeWheelers: 11, cars: 24, buses: 5, density: 56, status: 'Moderate', speed: 33 },
  { time: '00:40', total: 95, twoWheelers: 36, threeWheelers: 15, cars: 33, buses: 7, density: 64, status: 'Moderate', speed: 29 },
  { time: '00:50', total: 135, twoWheelers: 51, threeWheelers: 20, cars: 48, buses: 11, density: 78, status: 'High', speed: 21 },
  { time: '01:00', total: 178, twoWheelers: 68, threeWheelers: 27, cars: 64, buses: 13, density: 85, status: 'High', speed: 17 },
  { time: '01:10', total: 210, twoWheelers: 79, threeWheelers: 32, cars: 77, buses: 15, density: 72, status: 'High', speed: 24 },
  { time: '01:20', total: 234, twoWheelers: 88, threeWheelers: 36, cars: 85, buses: 17, density: 58, status: 'Moderate', speed: 32 },
  { time: '01:30', total: 248, twoWheelers: 94, threeWheelers: 38, cars: 89, buses: 18, density: 45, status: 'Moderate', speed: 36 },
];

// Histogram distribution bins for vehicle speeds
export const SAMPLE_SPEED_HISTOGRAM = [
  { bin: '0-15 km/h (Slow/Congested)', count: 28, densityLevel: 'High' },
  { bin: '16-30 km/h (Moderate)', count: 82, densityLevel: 'Moderate' },
  { bin: '31-45 km/h (Normal Flow)', count: 96, densityLevel: 'Moderate' },
  { bin: '46-60 km/h (Free Flow)', count: 34, densityLevel: 'Low' },
  { bin: '> 60 km/h (High Speed)', count: 8, densityLevel: 'Low' },
];

// Histogram distribution bins for vehicle counts per minute
export const SAMPLE_VOLUME_HISTOGRAM = [
  { interval: '1-10s', twoWheelers: 12, threeWheelers: 5, cars: 12, buses: 2, others: 1, total: 32 },
  { interval: '11-20s', twoWheelers: 18, threeWheelers: 8, cars: 16, buses: 3, others: 2, total: 47 },
  { interval: '21-30s', twoWheelers: 24, threeWheelers: 9, cars: 22, buses: 4, others: 2, total: 61 },
  { interval: '31-40s', twoWheelers: 16, threeWheelers: 7, cars: 18, buses: 3, others: 1, total: 45 },
  { interval: '41-50s', twoWheelers: 14, threeWheelers: 5, cars: 13, buses: 4, others: 2, total: 38 },
  { interval: '51-60s', twoWheelers: 10, threeWheelers: 4, cars: 8, buses: 2, others: 1, total: 25 },
];

// Density frequency histogram (time spent in each density tier)
export const SAMPLE_DENSITY_HISTOGRAM = [
  { densityRange: '0 - 20% (Very Low)', seconds: 18, vehiclesAvg: 18, status: 'Low' },
  { densityRange: '21 - 40% (Low)', seconds: 22, vehiclesAvg: 40, status: 'Low' },
  { densityRange: '41 - 60% (Moderate)', seconds: 34, vehiclesAvg: 85, status: 'Moderate' },
  { densityRange: '61 - 80% (High)', seconds: 12, vehiclesAvg: 160, status: 'High' },
  { densityRange: '81 - 100% (Critical)', seconds: 4, vehiclesAvg: 210, status: 'High' },
];

export const SAMPLE_HISTORY = [
  {
    id: 'job_101',
    videoName: 'highway_junction_cam01.mp4',
    date: '2026-11-23 18:45',
    duration: '01:30',
    fps: '29.97',
    resolution: '1920x1080',
    totalVehicles: 248,
    peakDensity: 'High (85%)',
    overallDensity: 'Moderate',
    processingTime: '52s',
    model: 'YOLO11x-Traffic',
    status: 'Completed',
  },
  {
    id: 'job_102',
    videoName: 'city_center_crossroad.mov',
    date: '2026-11-22 14:15',
    duration: '02:45',
    fps: '30.00',
    resolution: '1920x1080',
    totalVehicles: 412,
    peakDensity: 'High (92%)',
    overallDensity: 'High',
    processingTime: '1m 24s',
    model: 'YOLO11m-Traffic',
    status: 'Completed',
  },
  {
    id: 'job_103',
    videoName: 'morning_flyover_corridor.mp4',
    date: '2026-11-21 09:30',
    duration: '00:55',
    fps: '25.00',
    resolution: '1280x720',
    totalVehicles: 165,
    peakDensity: 'Moderate (64%)',
    overallDensity: 'Moderate',
    processingTime: '32s',
    model: 'YOLO11n-Traffic',
    status: 'Completed',
  },
  {
    id: 'job_104',
    videoName: 'toll_plaza_booth_4.avi',
    date: '2026-11-20 21:10',
    duration: '03:10',
    fps: '30.00',
    resolution: '1920x1080',
    totalVehicles: 95,
    peakDensity: 'Low (28%)',
    overallDensity: 'Low',
    processingTime: '40s',
    model: 'YOLO11n-Traffic',
    status: 'Completed',
  },
];
