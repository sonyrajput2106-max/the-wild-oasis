import { useQuery } from "@tanstack/react-query";
import { getUnavailableDates } from "../../services/apiPublicBooking";

export function useUnavailableDates(cabinId) {
  const { isLoading, data: unavailableDates = [] } = useQuery({
    queryKey: ["unavailable-dates", cabinId],
    queryFn: () => getUnavailableDates(cabinId),
    enabled: Boolean(cabinId),
  });

  return { isLoading, unavailableDates };
}
