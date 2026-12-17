export const BOOKING_SOURCES = [
  "direct",
  "booking_com",
  "expedia",
  "other",
] as const;

export type BookingSource = (typeof BOOKING_SOURCES)[number];

export const BOOKING_SOURCE_LABELS: Record<BookingSource, string> = {
  direct: "Direct",
  booking_com: "Booking.com",
  expedia: "Expedia",
  other: "Other",
};

export function isBookingSource(value: string): value is BookingSource {
  return BOOKING_SOURCES.some((source) => source === value);
}
