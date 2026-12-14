import { useQuery } from "@tanstack/react-query";
import { getBookingLink } from "../../services/apiPublicBooking";

export function useBookingLink(token) {
  const {
    isLoading,
    data: link,
    error,
  } = useQuery({
    queryKey: ["booking-link", token],
    queryFn: () => getBookingLink(token),
    retry: false,
  });

  return { isLoading, link, error };
}
