import supabase from "./supabase";

// Staff only (RLS: authenticated). The token is random and hard to guess.
export async function createBookingLink({ cabinId, expiresInDays = 7, note }) {
  const token = crypto.randomUUID().replaceAll("-", "");
  const expiresAt = new Date(
    Date.now() + expiresInDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data, error } = await supabase
    .from("booking_links")
    .insert([{ token, cabinId, expires_at: expiresAt, note }])
    .select()
    .single();

  if (error) {
    console.error(error);
    throw new Error("Booking link could not be created");
  }

  return data;
}

export async function getBookingLinks() {
  const { data, error } = await supabase
    .from("booking_links")
    .select("id, token, cabinId, created_at, expires_at, used_at, note")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    throw new Error("Booking links could not be loaded");
  }

  return data;
}
