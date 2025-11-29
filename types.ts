export interface DetectedObject {
  objectName: string;
  action: string;
  confidence: string; // High, Medium, Low
}

export interface AnalysisResponse {
  detections: DetectedObject[];
  summary: string;
}

export enum ScannerState {
  IDLE = 'IDLE',
  SCANNING = 'SCANNING',
  ANALYZING = 'ANALYZING',
  ERROR = 'ERROR'
}
