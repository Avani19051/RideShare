import React from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F, MAX } from "../theme";
import { T, useWide } from "./ui";

const TABS = {
  Groups: { label: "Find a ride", icon: "search" },
  CreateTrip: { label: "Offer a ride", icon: "add-circle-outline" },
  Profile: { label: "You", icon: "person-outline" },
};

/** Charcoal bar across the top on desktop, along the bottom on phones. */
export default function TabBar({ state, navigation }) {
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const items = state.routes.map((r, i) => {
    const on = state.index === i;
    const t = TABS[r.name];
    const go = () => {
      const e = navigation.emit({ type: "tabPress", target: r.key, canPreventDefault: true });
      if (!on && !e.defaultPrevented) navigation.navigate(r.name);
    };
    return (
      <Pressable key={r.key} role="tab" aria-selected={on} aria-label={t.label} onPress={go}
        style={({ hovered }) => ({
          flexDirection: wide ? "row" : "column", alignItems: "center", justifyContent: "center", gap: wide ? 8 : 3,
          height: wide ? 60 : 58, paddingHorizontal: wide ? 18 : 0, flex: wide ? undefined : 1,
          backgroundColor: hovered && wide ? "#30343C" : "transparent",
          borderTopWidth: wide ? 0 : 3, borderBottomWidth: wide ? 3 : 0, borderColor: on ? "#3FCB78" : "transparent",
        })}>
        <Ionicons name={t.icon} size={wide ? 18 : 21} color={on ? "#fff" : "#B8BFCA"} />
        <T style={{ fontFamily: on ? F.bold : F.medium, fontSize: wide ? 15 : 12, lineHeight: wide ? 20 : 16, color: on ? "#fff" : "#B8BFCA" }}>{t.label}</T>
      </Pressable>
    );
  });
  if (!wide) return <View role="tablist" style={{ flexDirection: "row", backgroundColor: C.ink, paddingBottom: insets.bottom }}>{items}</View>;
  return (
    <View style={{ backgroundColor: C.ink, paddingHorizontal: 32 }}>
      <View style={{ width: "100%", maxWidth: MAX, alignSelf: "center", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <T style={{ fontFamily: F.displayBold, fontSize: 21, lineHeight: 28, color: "#fff", letterSpacing: -0.4 }}>RideShare</T>
        <View role="tablist" style={{ flexDirection: "row", marginRight: -18 }}>{items}</View>
      </View>
    </View>
  );
}
