export const ROOM_STATUSES = [
  "occupied_clean",
  "occupied_dirty",
  "maintenance",
  "reserved",
  "vacant_dirty",
  "vacant_clean",
] as const;

export type RoomStatus = (typeof ROOM_STATUSES)[number];

export const ROOM_STATUS_LABELS: Record<RoomStatus, string> = {
  occupied_clean: "Occupied clean",
  occupied_dirty: "Occupied dirty",
  maintenance: "Maintenance",
  reserved: "Reserved",
  vacant_dirty: "Vacant dirty",
  vacant_clean: "Vacant clean",
};

export function isRoomStatus(value: string): value is RoomStatus {
  return ROOM_STATUSES.some((status) => status === value);
}

export function normalizeRoomStatus(value: string): RoomStatus {
  if (isRoomStatus(value)) return value;
  if (value === "available") return "vacant_clean";
  if (value === "occupied") return "occupied_clean";
  return "vacant_clean";
}
