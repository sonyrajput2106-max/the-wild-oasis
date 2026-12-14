import { useQuery } from "@tanstack/react-query";
import { getBookingLinks } from "../../services/apiBookingLinks";

// Staff only. Lists the links that were created.
export function useBookingLinks() {
  const { data: links, isLoading } = useQuery({
    queryKey: ["booking-links"],
    queryFn: getBookingLinks,
  });

  return { links, isLoading };
}
