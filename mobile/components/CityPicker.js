// A field that opens the list of cities the backend accepts, so a typo can't
// turn into "Invalid city" or an empty search.
import React, { useEffect, useMemo, useState } from "react";
import { FlatList, Modal, Platform, Pressable, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, F, R } from "../theme";
import { getCities } from "../lib/api";
import { FieldError, IconButton, Label, T, fieldBox, useWide } from "./ui";

export function CityList({ visible, title, onPick, onClose, popular = [], exclude = [], anyLabel }) {
  const [q, setQ] = useState("");
  const [cities, setCities] = useState(null);
  const wide = useWide();
  useEffect(() => { if (visible) { setQ(""); getCities().then(setCities); } }, [visible]);

  const rows = useMemo(() => {
    const skip = new Set(exclude.map((c) => c.toLowerCase()));
    const s = q.trim().toLowerCase();
    const all = (cities || []).filter((c) => !skip.has(c.toLowerCase()));
    if (!s) {
      const top = popular.filter((c) => !skip.has(c.toLowerCase()));
      const rest = all.filter((c) => !top.some((t) => t.toLowerCase() === c.toLowerCase()));
      return [...(anyLabel ? [{ name: "", label: anyLabel }] : []), ...top.map((name) => ({ name, note: "Rides coming up" })), ...rest.map((name) => ({ name }))];
    }
    return all.filter((c) => c.toLowerCase().includes(s))
      .sort((a, b) => a.toLowerCase().indexOf(s) - b.toLowerCase().indexOf(s) || a.localeCompare(b))
      .map((name) => ({ name }));
  }, [cities, q, popular, exclude, anyLabel]);

  const pick = (r) => { onPick(r.name); onClose(); };
  return (
    <Modal visible={visible} transparent animationType={wide ? "fade" : "slide"} onRequestClose={onClose}>
      <Pressable aria-label="Close" tabIndex={-1} onPress={onClose} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(20,22,28,0.55)", cursor: "auto" }} />
      <View style={{ flex: 1, justifyContent: wide ? "center" : "flex-end", alignItems: "center", pointerEvents: "box-none" }}>
        <View style={{ width: "100%", maxWidth: wide ? 460 : undefined, height: wide ? 560 : "82%", backgroundColor: "#fff", borderTopLeftRadius: R.panel, borderTopRightRadius: R.panel, borderRadius: wide ? R.panel : undefined, overflow: "hidden" }}>
          <View style={{ padding: 20, paddingBottom: 12, gap: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <T v="h2" heading>{title}</T>
              <IconButton icon="close" label="Close" bg={C.panel} size={40} onPress={onClose} />
            </View>
            <View style={fieldBox(true)}>
              <Ionicons name="search" size={18} color={C.slate} />
              <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Search cities" aria-label="Search cities" placeholderTextColor="#737C8A"
                autoCorrect={false} onSubmitEditing={() => rows[0] && pick(rows[0])}
                style={[{ flex: 1, minWidth: 0, fontFamily: F.body, fontSize: 16, color: C.text, paddingVertical: 12 }, Platform.OS === "web" && { outlineStyle: "none" }]} />
            </View>
          </View>
          <FlatList
            data={rows} keyExtractor={(r) => r.name || "any"} keyboardShouldPersistTaps="handled" initialNumToRender={20}
            ListEmptyComponent={<T style={{ padding: 20, color: C.slate }}>{cities === null ? "Loading cities…" : cities.length ? `No city matches “${q}”.` : "Couldn't load the city list. Check your connection and reopen."}</T>}
            renderItem={({ item }) => (
              <Pressable role="button" onPress={() => pick(item)}
                style={({ hovered, focused }) => ({ minHeight: 50, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: hovered || focused ? C.panel : "#fff" })}>
                <T style={{ fontFamily: item.note || !item.name ? F.bold : F.body, fontSize: 16 }}>{item.label || item.name}</T>
                {item.note ? <T v="small">{item.note}</T> : null}
              </Pressable>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

export default function CityField({ label, value, onChange, placeholder, error, icon, style, ...list }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={style}>
      <Label>{label}</Label>
      <Pressable role="button" aria-label={`${label}: ${value || placeholder}`} onPress={() => setOpen(true)} style={fieldBox(false, error)}>
        <Ionicons name={icon} size={18} color={C.slate} />
        <T numberOfLines={1} style={{ flex: 1, fontSize: 16, fontFamily: value ? F.medium : F.body, color: value ? C.ink : "#666F7D" }}>{value || placeholder}</T>
        <Ionicons name="chevron-down" size={16} color={C.slate} />
      </Pressable>
      <FieldError>{error}</FieldError>
      <CityList visible={open} title={label} onPick={onChange} onClose={() => setOpen(false)} {...list} />
    </View>
  );
}
