import { useQuery } from '@tanstack/react-query';
import { fetchHubReviews, hubReviewsQueryKey } from '@/services/review/hubReviews';

/** The signed-in person's recent reviews for the Review Hub, cached per viewer. */
export function useHubReviews(viewerId: string | null | undefined) {
  return useQuery({
    queryKey: hubReviewsQueryKey(viewerId),
    queryFn: () => fetchHubReviews(viewerId as string),
    enabled: !!viewerId,
    retry: 1,
  });
}
