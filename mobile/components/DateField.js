import React, { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import DateTimePickerModal from "react-native-modal-datetime-picker";
import { Ionicons } from "@expo/vector-icons";
import { C, F } from "../theme";
import { dayLabel, timeLabel } from "../lib/format";
import { FieldError, Label, T, fieldBox } from "./ui";

const pad = (n) => String(n).padStart(2, "0");
const dateValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeValue = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** mode "date" or "time". Changes only that half of the value. */
export default function DateField({ label, mode, value, onChange, error, style }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(false);

  function merge(from) {
    const d = new Date(value);
    if (mode === "date") d.setFullYear(from.getFullYear(), from.getMonth(), from.getDate());
    else d.setHours(from.getHours(), from.getMinutes(), 0, 0);
    onChange(d);
  }
  function fromInput(v) {
    if (!v) return;
    const d = mode === "date" ? new Date(`${v}T00:00`) : new Date(`2000-01-01T${v}`);
    if (!isNaN(d.getTime())) merge(d);
  }

  return (
    <View style={style}>
      <Label>{label}</Label>
      {Platform.OS === "web" ? (
        <View style={fieldBox(focus, error)}>
          <input
            type={mode} aria-label={label} required
            value={mode === "date" ? dateValue(value) : timeValue(value)}
            min={mode === "date" ? dateValue(new Date()) : undefined}
            onChange={(e) => fromInput(e.target.value)}
            onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
            style={{ flex: 1, minWidth: 0, width: "100%", height: 48, border: 0, outline: "none", background: "transparent", fontFamily: F.medium, fontSize: 16, color: C.ink }}
          />
        </View>
      ) : (
        <>
          <Pressable role="button" onPress={() => setOpen(true)} style={fieldBox(false, error)}>
            <Ionicons name={mode === "date" ? "calendar-outline" : "time-outline"} size={18} color={C.slate} />
            <T style={{ fontSize: 16, fontFamily: F.medium }}>{mode === "date" ? dayLabel(value) : timeLabel(value)}</T>
          </Pressable>
          <DateTimePickerModal isVisible={open} mode={mode} date={value} minimumDate={mode === "date" ? new Date() : undefined}
            onConfirm={(d) => { setOpen(false); merge(d); }} onCancel={() => setOpen(false)} />
        </>
      )}
      <FieldError>{error}</FieldError>
    </View>
  );
}
