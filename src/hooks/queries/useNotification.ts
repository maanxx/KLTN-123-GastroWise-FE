import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '@/lib/api/notification.api';

export const useGetNotifications = () => {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: notificationApi.getUserNotifications,
    // Backend NotificationsModule is not active yet; avoid broken 404 polling every 30s
    enabled: false,
  });
};

export const useMarkNotificationAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
};
