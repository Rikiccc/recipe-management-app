export type ReportStatus = 'NEW' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export type ReportTargetType = 'RECIPE' | 'COMMENT' | 'PHOTO';

export interface ContentReport {
  id: number;
  targetType: ReportTargetType;
  targetId: number;
  targetTitle: string;
  reason: string;
  status: ReportStatus;
  rejectionReason: string | null;
  reporterUsername: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface CreateReportRequest {
  targetType: ReportTargetType;
  targetId: number;
  reason: string;
}
