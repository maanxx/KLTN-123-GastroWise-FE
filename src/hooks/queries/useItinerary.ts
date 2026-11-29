import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { itineraryApi, type GenerateItineraryPayload } from '@/lib/api/itinerary.api';
import { useAuthStore } from '@/stores/useAuthStore';

export const useGenerateItinerary = () => {
  return useMutation({
    mutationFn: (payload: GenerateItineraryPayload) => itineraryApi.generate(payload),
  });
};

export const useUpdateItineraryStatus = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (status: 'generated' | 'confirmed' | 'completed' | 'cancelled') =>
      itineraryApi.updateStatus(id, status),
    onSuccess: (updated) => {
      queryClient.setQueryData(['itineraries', id], updated);
      queryClient.invalidateQueries({ queryKey: ['itineraries'] });
    },
  });
};

export const useGetItineraries = () => {
  const { isAuthenticated } = useAuthStore();
  return useQuery({
    queryKey: ['itineraries'],
    queryFn: itineraryApi.getItineraries,
    enabled: isAuthenticated,
  });
};

export const useGetItineraryById = (id: string) => {
  const { isAuthenticated } = useAuthStore();
  const isObjectId = typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
  return useQuery({
    queryKey: ['itineraries', id],
    queryFn: () => itineraryApi.getItineraryById(id),
    enabled: isAuthenticated && !!id && isObjectId,
  });
};
