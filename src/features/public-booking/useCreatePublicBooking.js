import { useMutation } from "@tanstack/react-query";
import { createPublicBooking } from "../../services/apiPublicBooking";
import toast from "react-hot-toast";

export function useCreatePublicBooking() {
  const { mutate: createBooking, isLoading: isCreating } = useMutation({
    mutationFn: createPublicBooking,
    onError: (err) => {
      toast.error(err.message);
    },
  });

  return { createBooking, isCreating };
}
