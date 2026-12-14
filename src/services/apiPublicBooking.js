import supabase from "./supabase";

// Read a shared booking link. Returns null when the link is unknown, expired
// or already used. This is the only thing anon users can read.
export async function getBookingLink(token) {
  const { data, error } = await supabase.rpc("get_booking_link", {
    p_token: token,
  });

  if (error) {
    console.error(error);
    throw new Error("This booking link could not be loaded");
  }

  return data?.[0] ?? null;
}

// Booked date ranges for one cabin. Dates only, no guest data.
export async function getUnavailableDates(cabinId) {
  const { data, error } = await supabase.rpc("cabin_unavailable_dates", {
    p_cabin_id: cabinId,
  });

  if (error) {
    console.error(error);
    throw new Error("Booked dates could not be loaded");
  }

  return data ?? [];
}

// The database validates the link, checks availability and computes the price.
export async function createPublicBooking(payload) {
  const { data, error } = await supabase.rpc("create_public_booking", payload);

  if (error) {
    console.error(error);
    throw new Error(error.message || "Booking could not be created");
  }

  return data;
}
