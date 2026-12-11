import { ReportStatus, ReportTargetType } from '../../core/models';

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  NEW: 'Nova',
  ACCEPTED: 'Prihvaćena',
  REJECTED: 'Odbijena',
  WITHDRAWN: 'Povučena',
};

export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
  RECIPE: 'Recept',
  COMMENT: 'Komentar',
  PHOTO: 'Fotografija',
};
