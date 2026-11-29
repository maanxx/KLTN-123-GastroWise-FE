export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  is_read: boolean;
  type: string;
  created_at: string;
}

/**
 * Notifications endpoint is not yet implemented on the current backend gateway.
 * Disabled cleanly instead of polling non-existent `/notifications` (404) or returning fake mock alerts.
 */
export const notificationApi = {
  getUserNotifications: async (): Promise<Notification[]> => {
    return [];
  },

  markAsRead: async (_id: string): Promise<{ success: boolean }> => {
    throw new Error('Tính năng thông báo hiện chưa được backend hỗ trợ.');
  },
};
