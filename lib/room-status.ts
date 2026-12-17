export const ROOM_STATUSES = [
  "occupied",
  "maintenance",
  "reserved",
  "vacant_dirty",
  "vacant_clean",
] as const;

export type RoomStatus = (typeof ROOM_STATUSES)[number];

export const ROOM_STATUS_LABELS: Record<RoomStatus, string> = {
  occupied: "Occupied",
  maintenance: "MAINT.",
  reserved: "V/Ready",
  vacant_dirty: "V/Dirty",
  vacant_clean: "V/Clean",
};

export function isRoomStatus(value: string): value is RoomStatus {
  return ROOM_STATUSES.some((status) => status === value);
}

export function normalizeRoomStatus(value: string): RoomStatus {
  if (isRoomStatus(value)) return value;
  if (value === "available") return "vacant_clean";
  if (value === "occupied_clean" || value === "occupied_dirty") return "occupied";
  return "vacant_clean";
}
