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

export type ReportScope = 'ACTIVE' | 'PROCESSED' | 'WITHDRAWN' | 'ALL';

export interface AdminReport {
  id: number;
  targetType: ReportTargetType;
  targetId: number;
  targetTitle: string;
  reason: string;
  status: ReportStatus;
  rejectionReason: string | null;
  contentRemoved: boolean;
  reporterId: number;
  reporterUsername: string;
  resolvedByUsername: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface ReportedContent {
  available: boolean;
  title: string;
  authorId: number | null;
  authorUsername: string | null;
  imageUrl: string | null;
  description: string | null;
  link: string | null;
}

export interface AdminReportDetail {
  report: AdminReport;
  content: ReportedContent;
  openReportsForContent: number;
}
