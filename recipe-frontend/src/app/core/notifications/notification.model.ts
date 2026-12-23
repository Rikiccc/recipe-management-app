export type NotificationStatusFilter = 'ALL' | 'UNREAD' | 'READ';

export interface NotificationItem {
  id: number;
  type: string | null;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface UnreadCountResponse {
  unreadCount: number;
}

export interface NotificationPageResponse {
  content: NotificationItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}