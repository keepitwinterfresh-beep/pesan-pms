"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useAppMode } from "@/components/app-mode-provider";
import { BusinessSalesList } from "./business-sales-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  isRoomStatus,
  normalizeRoomStatus,
  ROOM_STATUSES,
  ROOM_STATUS_LABELS,
  type RoomStatus,
} from "@/lib/room-status";

type Room = {
  id: string;
  propertyId: string;
  propertyName: string;
  name: string;
  type: string;
  capacity: number;
  rate: number;
  description: string | null;
  status: RoomStatus;
  currentGuestName: string | null;
  checkOutDate: string | null;
};

type RoomsResponse = {
  rooms?: Array<Omit<Room, "status"> & { status: string }>;
  error?: string;
};

type RoomActionResponse = {
  error?: string;
};

const statusColorClasses: Record<RoomStatus, string> = {
  occupied: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  maintenance: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  reserved: "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900",
  vacant_dirty: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  vacant_clean: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

const cardStatusLabels: Record<RoomStatus, string> = {
  occupied: "Occupied",
  maintenance: "MAINT.",
  reserved: "V/Ready",
  vacant_dirty: "V/Dirty",
  vacant_clean: "V/Clean",
};

const cardGlowClasses: Record<RoomStatus, string> = {
  occupied: "border-red-500/60 shadow-[0_0_18px_rgba(239,68,68,0.28)]",
  maintenance: "border-blue-500/60 shadow-[0_0_18px_rgba(59,130,246,0.28)]",
  reserved: "border-zinc-900/60 shadow-[0_0_18px_rgba(24,24,27,0.24)] dark:border-zinc-100/60 dark:shadow-[0_0_18px_rgba(244,244,245,0.18)]",
  vacant_dirty: "border-emerald-500/60 shadow-[0_0_18px_rgba(16,185,129,0.28)]",
  vacant_clean: "border-emerald-500/60 shadow-[0_0_18px_rgba(16,185,129,0.28)]",
};

const roomStatusFilters = [
  { value: "occupied", label: "Occupied", statuses: ["occupied"] },
  { value: "maintenance", label: "MAINT.", statuses: ["maintenance"] },
  { value: "reserved", label: "V/Ready", statuses: ["reserved"] },
  { value: "vacant_dirty", label: "V/Dirty", statuses: ["vacant_dirty"] },
  { value: "vacant_clean", label: "V/Clean", statuses: ["vacant_clean"] },
] as const satisfies readonly {
  value: string;
  label: string;
  statuses: readonly RoomStatus[];
}[];

type RoomStatusFilter = (typeof roomStatusFilters)[number]["value"];

const roomTypeFilters = [
  { value: "K", label: "K" },
  { value: "DB", label: "Double Bed" },
  { value: "Q", label: "Queen" },
] as const;

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString();
}

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function RoomsPage() {
  const { mode } = useAppMode();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [savingRateRoomId, setSavingRateRoomId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [roomTypeFilter, setRoomTypeFilter] = useState("all");
  const [statusFilters, setStatusFilters] = useState<RoomStatusFilter[]>([]);
  const [openStatusRoomId, setOpenStatusRoomId] = useState<string | null>(null);
  const [view, setView] = useState<"cards" | "list">("cards");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadRooms() {
      if (mode === "business") {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      try {
        const response = await fetch("/api/rooms");
        const result: RoomsResponse = await response.json();
        if (!response.ok) throw new Error(result.error || "Failed to load rooms");
        if (!Array.isArray(result.rooms)) throw new Error("The room list could not be read");
        if (!cancelled) {
          const loadedRooms = result.rooms.map((room) => ({
            ...room,
            status: normalizeRoomStatus(room.status),
          }));
          setRooms(loadedRooms);
          setRateDrafts(
            Object.fromEntries(loadedRooms.map((room) => [room.id, String(room.rate)])),
          );
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "Failed to load rooms");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadRooms();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const filteredRooms = useMemo(() => {
    const search = searchTerm.toLowerCase();
    return rooms
      .filter((room) => {
        const matchesSearch =
          room.name.toLowerCase().includes(search) ||
          room.propertyName.toLowerCase().includes(search) ||
          room.type.toLowerCase().includes(search);
        const matchesRoomType = roomTypeFilter === "all" || room.type === roomTypeFilter;
        const matchesStatus =
          statusFilters.length === 0 ||
          roomStatusFilters.some(
            (filter) =>
              statusFilters.includes(filter.value) &&
              filter.statuses.some((status) => status === room.status),
          );
        return matchesSearch && matchesRoomType && matchesStatus;
      })
      .sort((a, b) => Number(b.status === "reserved") - Number(a.status === "reserved"));
  }, [rooms, searchTerm, roomTypeFilter, statusFilters]);

  async function updateRoomStatus(roomId: string, status: RoomStatus) {
    setErrorMessage("");
    try {
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result: RoomActionResponse = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to update room status");
      setRooms((current) =>
        current.map((room) => (room.id === roomId ? { ...room, status } : room)),
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update room status");
    }
  }

  async function updateRoomRate(roomId: string) {
    const rawRate = rateDrafts[roomId] ?? "";
    const rate = Number(rawRate);
    if (
      rawRate.trim() === "" ||
      !Number.isSafeInteger(rate) ||
      rate < 0 ||
      rate > 100000000
    ) {
      setErrorMessage("Enter a whole nightly rate between $0 and $100,000,000.");
      return;
    }

    setErrorMessage("");
    setSavingRateRoomId(roomId);
    try {
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rate }),
      });
      const result: RoomActionResponse = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to update room rate");
      setRooms((current) =>
        current.map((room) => (room.id === roomId ? { ...room, rate } : room)),
      );
      setRateDrafts((current) => ({ ...current, [roomId]: String(rate) }));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update room rate");
    } finally {
      setSavingRateRoomId((current) => (current === roomId ? null : current));
    }
  }

  async function deleteRoom(room: Room) {
    if (!window.confirm(`Delete ${room.name}? This cannot be undone.`)) return;

    setErrorMessage("");
    try {
      const response = await fetch(`/api/rooms/${room.id}`, { method: "DELETE" });
      const result: RoomActionResponse = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to delete room");
      setRooms((current) => current.filter((item) => item.id !== room.id));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to delete room");
    }
  }

  if (mode === "business") return <BusinessSalesList />;

  function renderStatusSelect(room: Room) {
    return (
      <Select
        value={room.status}
        onValueChange={(value) => {
          if (isRoomStatus(value)) void updateRoomStatus(room.id, value);
        }}
      >
        <SelectTrigger aria-label={`Status for ${room.name}`} className="w-full min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ROOM_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {ROOM_STATUS_LABELS[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  function renderCardStatusPicker(room: Room) {
    return (
      <Popover
        open={openStatusRoomId === room.id}
        onOpenChange={(open) => setOpenStatusRoomId(open ? room.id : null)}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-auto p-0 hover:bg-transparent"
            aria-label={`Change status for ${room.name}. Current status: ${cardStatusLabels[room.status]}`}
          >
            <Badge className={`${statusColorClasses[room.status]} cursor-pointer`}>
              {cardStatusLabels[room.status]}
            </Badge>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-44 p-1">
          <div className="flex flex-col">
            {ROOM_STATUSES.map((status) => (
              <Button
                key={status}
                type="button"
                variant="ghost"
                className="justify-start"
                onClick={() => {
                  setOpenStatusRoomId(null);
                  if (room.status !== status) void updateRoomStatus(room.id, status);
                }}
              >
                {ROOM_STATUS_LABELS[status]}
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  function renderRateEditor(room: Room) {
    return (
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={0}
          max={100000000}
          step={1}
          aria-label={`Nightly rate for ${room.name}`}
          className="w-24"
          value={rateDrafts[room.id] ?? String(room.rate)}
          onChange={(event) =>
            setRateDrafts((current) => ({ ...current, [room.id]: event.target.value }))
          }
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={savingRateRoomId === room.id}
          onClick={() => void updateRoomRate(room.id)}
        >
          {savingRateRoomId === room.id ? "Saving..." : "Save"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Rooms</h3>
          <p className="text-sm text-muted-foreground">Manage rooms, availability, and housekeeping status.</p>
        </div>
        <Button asChild>
          <Link href="/dashboard/rooms/add">
            <Plus className="mr-2 h-4 w-4" />
            Add Room
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>All Rooms</CardTitle>
              <CardDescription>
                {isLoading ? "Loading rooms..." : `${filteredRooms.length} of ${rooms.length} rooms`}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search rooms..."
                  className="pl-8"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>
              <Select value={roomTypeFilter} onValueChange={setRoomTypeFilter}>
                <SelectTrigger className="w-44" aria-label="Filter by room type">
                  <SelectValue placeholder="All room types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All room types</SelectItem>
                  {roomTypeFilters.map((roomType) => (
                    <SelectItem key={roomType.value} value={roomType.value}>
                      {roomType.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className="w-44 justify-between">
                    {statusFilters.length === 0
                      ? "All statuses"
                      : `${statusFilters.length} status${statusFilters.length === 1 ? "" : "es"}`}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-48 p-2">
                  <div className="space-y-1">
                    {roomStatusFilters.map((status) => (
                      <label
                        key={status.value}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                      >
                        <Checkbox
                          checked={statusFilters.includes(status.value)}
                          onCheckedChange={(checked) =>
                            setStatusFilters((current) =>
                              checked
                                ? [...current, status.value]
                                : current.filter((value) => value !== status.value),
                            )
                          }
                        />
                        {status.label}
                      </label>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
              <div className="flex rounded-md border p-1" role="group" aria-label="Room view">
                <Button
                  type="button"
                  size="sm"
                  variant={view === "cards" ? "default" : "ghost"}
                  aria-pressed={view === "cards"}
                  aria-label="Card view"
                  onClick={() => setView("cards")}
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={view === "list" ? "default" : "ghost"}
                  aria-pressed={view === "list"}
                  aria-label="List view"
                  onClick={() => setView("list")}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {errorMessage && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {errorMessage}
            </p>
          )}

          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading rooms...</p>
          ) : filteredRooms.length === 0 ? (
            <div className="py-10 text-center">
              <BedDouble className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {rooms.length === 0 ? "No rooms yet. Add a room to get started." : "No rooms match your filters."}
              </p>
            </div>
          ) : view === "list" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Room</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Bed Type</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12 text-right">Delete</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRooms.map((room) => (
                  <TableRow key={room.id}>
                    <TableCell>
                      <p className="font-medium">{room.name}</p>
                      {room.status === "occupied" ? (
                        <p className="text-xs text-muted-foreground">
                          {room.currentGuestName ?? "No linked booking"} · Check-out:{" "}
                          {room.checkOutDate ? formatDate(room.checkOutDate) : "Not available"}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>{room.propertyName}</TableCell>
                    <TableCell>{room.type}</TableCell>
                    <TableCell>{room.capacity} guests</TableCell>
                    <TableCell>{renderRateEditor(room)}</TableCell>
                    <TableCell>{renderStatusSelect(room)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${room.name}`}
                        onClick={() => void deleteRoom(room)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {filteredRooms.map((room) => (
                <Card
                  key={room.id}
                  className={`overflow-hidden rounded-2xl border ${cardGlowClasses[room.status]} ${
                    room.status === "occupied" && room.checkOutDate === localDate(new Date())
                      ? "motion-safe:animate-pulse border-red-500 shadow-[0_0_22px_rgba(239,68,68,0.65)]"
                      : ""
                  }`}
                >
                  <CardHeader className="p-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{room.name}</CardTitle>
                      <div className="flex shrink-0 items-center gap-1">
                        {renderCardStatusPicker(room)}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Delete ${room.name}`}
                          onClick={() => void deleteRoom(room)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-1 p-2 pt-0">
                    <p className="text-sm text-muted-foreground">
                      {room.type} · {room.capacity} guests
                    </p>
                    {room.status === "occupied" ? (
                      <div className="flex flex-wrap items-center justify-between gap-x-2 rounded-md bg-muted/50 px-2 py-1 text-xs">
                        <span className="font-medium">{room.currentGuestName ?? "No linked booking"}</span>
                        <span className="text-muted-foreground">
                          Out: {room.checkOutDate ? formatDate(room.checkOutDate) : "Not available"}
                        </span>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
