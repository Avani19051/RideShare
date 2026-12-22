import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, F, R } from "../theme";
import { dayLabel, firstName, isWomenOnly, plural, skyFor, timeLabel } from "../lib/format";
import Scene from "./Scene";
import { SeatRow } from "./People";
import { T } from "./ui";

function knownLine(friends = []) {
  const first = friends.filter((f) => f.degree === 1);
  if (first.length) {
    const names = first.slice(0, 2).map((f) => firstName(f.name)).join(" and ");
    return `${names}${first.length > 2 ? ` and ${first.length - 2} more you know` : ""} ${first.length > 1 ? "are" : "is"} going`;
  }
  const f = friends[0];
  if (!f) return null;
  if (f.degree === 2 && f.via?.[0]) return `${firstName(f.name)} knows ${firstName(f.via[0].name)}`;
  return `${plural(friends.length, "person", "people")} linked to you`;
}

export function WomenTag() {
  return (
    <View style={{ flexDirection: "row", gap: 5, alignItems: "center", backgroundColor: C.plumSoft, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Ionicons name="female" size={12} color={C.plum} />
      <T style={{ fontFamily: F.bold, fontSize: 12, lineHeight: 17, color: C.plum }}>Women only</T>
    </View>
  );
}

export default function RideCard({ ride, uid, onPress, preview, sceneHeight = 132 }) {
  const [hover, setHover] = useState(false);
  const members = ride.members || [];
  const mine = members.some((m) => Number(m.uid) === Number(uid)) || Number(ride.created_by) === Number(uid);
  const known = knownLine(ride.mutual_friends);
  const stops = (ride.route || []).slice(1, -1);
  const full = ride.seats_left <= 0;
  const start = ride.start || ride.route?.[0];
  const dest = ride.dest || ride.route?.[ride.route.length - 1];

  const body = (
    <>
      <Scene sky={skyFor(ride.departure_date)} height={sceneHeight} driving={hover} riders={members.length} jeepX={0.34} jeepWidth={118} />
      <View style={{ padding: 18, gap: 12, flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <T v="strong">{dayLabel(ride.departure_date)}, {timeLabel(ride.departure_date)}</T>
          {isWomenOnly(ride) ? <WomenTag /> : null}
        </View>
        <View>
          <T style={{ color: C.slate }}>{start || "From"} to</T>
          <T v="city" numberOfLines={1} style={{ color: C.ink }}>{dest || "Where?"}</T>
          <T v="small" numberOfLines={1} style={{ marginTop: 2 }}>{stops.length ? `Stops at ${stops.join(", ")}` : "No stops on the way"}</T>
        </View>
        {known ? (
          <View style={{ flexDirection: "row", gap: 7, alignItems: "center" }}>
            <Ionicons name="people" size={16} color={C.green} />
            <T numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 14, color: "#0A5F2E", flexShrink: 1 }}>{known}</T>
          </View>
        ) : null}
        <View style={{ marginTop: "auto", paddingTop: 14, borderTopWidth: 1, borderColor: C.line, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <SeatRow members={members} capacity={ride.capacity} size={30} max={5} />
          <T style={{ fontFamily: F.bold, fontSize: 14, color: mine && !preview ? C.green : full ? C.slate : C.ink }}>
            {mine && !preview ? "You're going" : full ? "Full" : `${plural(ride.seats_left, "seat")} left`}
          </T>
        </View>
      </View>
    </>
  );
  const box = { backgroundColor: C.panel, borderRadius: R.panel, overflow: "hidden", flex: 1 };
  if (preview) return <View style={box}>{body}</View>;
  return (
    <Pressable role="button" onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
      aria-label={`${start} to ${dest}, ${dayLabel(ride.departure_date)} ${timeLabel(ride.departure_date)}, ${full ? "full" : plural(ride.seats_left, "seat") + " left"}`}
      style={box}>
      {body}
    </Pressable>
  );
}

/** Rides in one, two or three columns. */
export function RideGrid({ rides, width, ...p }) {
  const cols = width >= 960 ? 3 : width >= 620 ? 2 : 1;
  const gap = 20;
  const w = (width - gap * (cols - 1)) / cols;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
      {rides.map((r) => (
        <View key={r.gid} style={{ width: cols === 1 ? "100%" : Math.floor(w) }}>
          <RideCard ride={r} uid={p.uid} onPress={() => p.onOpen(r)} />
        </View>
      ))}
    </View>
  );
}
