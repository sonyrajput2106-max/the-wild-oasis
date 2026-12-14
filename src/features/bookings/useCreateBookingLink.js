import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBookingLink } from "../../services/apiBookingLinks";
import toast from "react-hot-toast";

// Staff only. The database policy allows this for logged-in users.
export function useCreateBookingLink() {
  const queryClient = useQueryClient();

  const { mutate: createLink, isLoading: isCreatingLink } = useMutation({
    mutationFn: createBookingLink,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["booking-links"] });
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  return { createLink, isCreatingLink };
}
