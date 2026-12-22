import React from "react";
import { View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { C, F } from "../theme";
import { firstName, initials } from "../lib/format";
import { T } from "./ui";

const TINTS = [["#DFF3E6", "#0A5F2E"], ["#E3EAFB", "#27488F"], ["#FBEBD0", "#7A4B00"], ["#F8E6F1", "#7A2360"], ["#DDF1F2", "#0F5A60"]];
export function Avatar({ name, uid = 0, size = 40, ring }) {
  const [bg, fg] = TINTS[Number(uid) % TINTS.length];
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center", borderWidth: ring ? 2 : 0, borderColor: ring }}>
      <T style={{ fontFamily: F.bold, fontSize: size * 0.36, lineHeight: size * 0.5, color: fg }}>{initials(name)}</T>
    </View>
  );
}

/** How you know someone, in one plain line. */
export function linkText(f) {
  if (!f) return null;
  const via = (f.via || []).map((v) => v.name);
  if (f.degree === 1) return "You're connected";
  if (via.length === 1) return `Connected to ${via[0]}`;
  if (via.length > 1) return `Through ${via.join(", then ")}`;
  return `${f.degree_label} connection`;
}

/** You, whoever is in between, and them, joined by a line. */
export function LinkChain({ friend }) {
  if (!friend || friend.degree < 2 || !friend.via?.length) return null;
  const stops = ["You", ...friend.via.map((v) => firstName(v.name)), firstName(friend.name)];
  return (
    <View aria-label={stops.join(", then ")} style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginTop: 6, rowGap: 4 }}>
      {stops.map((s, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center" }}>
          {i ? <View style={{ width: 16, height: 2, backgroundColor: C.green }} /> : null}
          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, backgroundColor: C.greenSoft }}>
            <T style={{ fontFamily: F.medium, fontSize: 12, lineHeight: 17, color: "#0A5F2E" }}>{s}</T>
          </View>
        </View>
      ))}
    </View>
  );
}

export function DegreeTag({ friend }) {
  if (!friend) return null;
  return (
    <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 4, backgroundColor: friend.degree === 1 ? C.green : C.panel }}>
      <T style={{ fontFamily: F.bold, fontSize: 12, lineHeight: 18, color: friend.degree === 1 ? "#fff" : C.slate }}>{friend.degree_label}</T>
    </View>
  );
}

export function PersonRow({ person, line, tag, extra, children }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
      <Avatar name={person.name} uid={person.uid} />
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <T v="strong">{person.name || "Student"}</T>{tag}
        </View>
        {line ? <T v="small">{line}</T> : null}
        {extra}
      </View>
      {children ? <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>{children}</View> : null}
    </View>
  );
}

export function Status({ icon, label, color = C.slate }) {
  return (
    <View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
      <Ionicons name={icon} size={16} color={color} />
      <T style={{ fontFamily: F.medium, fontSize: 14, color }}>{label}</T>
    </View>
  );
}

/** One circle per seat: riders first, then the seats still free. */
export function SeatRow({ members = [], capacity = 0, size = 34, max = 6, bg = C.panel }) {
  const shown = members.slice(0, max);
  const free = Math.max(0, Math.min(max, capacity) - shown.length);
  const more = Math.max(0, capacity - max);
  return (
    <View aria-label={`${members.length} of ${capacity} seats taken`} style={{ flexDirection: "row", alignItems: "center" }}>
      {shown.map((m, i) => (
        <Animated.View key={m.uid} entering={ZoomIn.springify().damping(12)} style={{ marginLeft: i ? -7 : 0 }}>
          <Avatar name={m.name} uid={m.uid} size={size} ring={bg} />
        </Animated.View>
      ))}
      {Array.from({ length: free }, (_, i) => (
        <View key={`free${i}`} style={{ width: size - 3, height: size - 3, borderRadius: size, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#8D97A6", marginLeft: 4 }} />
      ))}
      {more ? <T v="small" style={{ marginLeft: 6 }}>+{more}</T> : null}
    </View>
  );
}
