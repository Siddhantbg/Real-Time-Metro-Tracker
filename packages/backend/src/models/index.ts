/**
 * MongoDB models and aggregation pipelines
 */

export { SignalReportModel } from './SignalReport';
export type { SignalReportDocument } from './SignalReport';
export { TrainPositionModel } from './TrainPosition';
export type { TrainPositionDocument } from './TrainPosition';
export { RouteModel } from './Route';
export type { RouteDocument } from './Route';
export { SignalClusterModel } from './SignalCluster';
export type { SignalClusterDocument } from './SignalCluster';

export {
  createSignalClusteringPipeline,
  createRecentTrainPositionsPipeline,
  createRouteStatsPipeline,
  createDataCleanupPipeline
} from './aggregations';