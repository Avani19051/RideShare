import React, { useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { BRAND, C, F, R, WIDE } from "../theme";

export const useWide = () => useWindowDimensions().width >= WIDE;

const TYPE = {
  hero: { fontFamily: F.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  city: { fontFamily: F.light, fontSize: 30, lineHeight: 35, letterSpacing: -0.6 },
  h2: { fontFamily: F.display, fontSize: 21, lineHeight: 27 },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 22 },
  strong: { fontFamily: F.bold, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.slate },
};
export function T({ v = "body", style, heading, ...p }) {
  return <Text {...(heading ? { role: "heading" } : {})} style={[{ color: C.text }, TYPE[v], style]} {...p} />;
}

/** Pressable that dips slightly under the finger. */
export function Press({ style, children, disabled, outerStyle, ...p }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View style={[a, outerStyle]}>
      <Pressable
        role="button" disabled={disabled}
        onPressIn={() => { s.value = withTiming(0.975, { duration: 80 }); }}
        onPressOut={() => { s.value = withSpring(1, { damping: 14, stiffness: 320 }); }}
        style={style} {...p}
      >{children}</Pressable>
    </Animated.View>
  );
}

const KINDS = {
  primary: { bg: C.green, hover: "#096A32", fg: "#fff" },
  brand: { bg: BRAND.red, hover: BRAND.deep, fg: "#fff" },
  dark: { bg: C.ink, hover: "#363A43", fg: "#fff" },
  light: { bg: "#fff", hover: "#E9EDF3", fg: C.ink, border: C.line },
  danger: { bg: "#fff", hover: C.redSoft, fg: "#B3232E", border: "#EBC3C6" },
};
export function Button({ title, icon, kind = "primary", loading, disabled, small, outerStyle, ...p }) {
  const k = KINDS[kind];
  return (
    <Press
      disabled={disabled || loading} outerStyle={outerStyle} aria-busy={!!loading} aria-label={title}
      style={({ hovered }) => ({
        minHeight: small ? 40 : 52, paddingHorizontal: small ? 14 : 22, borderRadius: R.button,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
        backgroundColor: hovered ? k.hover : k.bg, opacity: disabled ? 0.5 : 1,
        borderWidth: k.border ? 1 : 0, borderColor: k.border,
      })}
      {...p}
    >
      {loading ? <ActivityIndicator color={k.fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 19} color={k.fg} /> : null}
          <Text style={{ fontFamily: F.bold, fontSize: small ? 14 : 16, color: k.fg }}>{title}</Text>
        </>
      )}
    </Press>
  );
}

export function IconButton({ icon, label, color = C.ink, bg = "#fff", size = 44, ...p }) {
  return (
    <Press aria-label={label} accessibilityLabel={label}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" }} {...p}>
      <Ionicons name={icon} size={20} color={color} />
    </Press>
  );
}

export function Chip({ label, on, icon, onPress, ...p }) {
  return (
    <Press onPress={onPress} aria-pressed={!!on}
      style={({ hovered }) => ({
        minHeight: 40, paddingHorizontal: 14, borderRadius: R.button, flexDirection: "row", gap: 6,
        alignItems: "center", borderWidth: 1,
        borderColor: on ? C.ink : hovered ? C.slate : C.line, backgroundColor: on ? C.ink : "#fff",
      })} {...p}>
      {icon ? <Ionicons name={icon} size={15} color={on ? "#fff" : C.slate} /> : null}
      <Text style={{ fontFamily: F.medium, fontSize: 14, color: on ? "#fff" : C.text }}>{label}</Text>
    </Press>
  );
}

/** Two to four mutually exclusive views. */
export function Segments({ options, value, onChange, style, accent = C.green }) {
  return (
    <View role="tablist" style={[{ flexDirection: "row", borderBottomWidth: 1, borderColor: C.line }, style]}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} role="tab" aria-selected={on} onPress={() => onChange(o.key)}
            style={{ flexGrow: 1, flexBasis: 0, minHeight: 50, alignItems: "center", justifyContent: "center", borderBottomWidth: 3, marginBottom: -1, borderColor: on ? accent : "transparent" }}>
            <Text style={{ fontFamily: on ? F.bold : F.medium, fontSize: 15, color: on ? C.ink : C.slate }}>
              {o.label}{o.count != null ? ` ${o.count}` : ""}
            </Text>
            {o.dot ? <View style={{ position: "absolute", top: 10, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: C.red }} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export const fieldBox = (focus, error) => ({
  minHeight: focus ? 56 : 54, margin: focus ? 0 : 1, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14,
  borderWidth: focus ? 2 : 1, borderRadius: R.field, backgroundColor: "#fff",
  borderColor: error ? C.red : focus ? C.green : "#B9C1CD",
});

export function Label({ children, hint }) {
  return (
    <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.text, marginBottom: 6 }}>
      {children}{hint ? <Text style={{ fontFamily: F.body, color: C.slate }}>{"  "}{hint}</Text> : null}
    </Text>
  );
}
export function FieldError({ children }) {
  return children ? <Text role="alert" style={{ fontFamily: F.medium, fontSize: 13, color: "#B3232E", marginTop: 5 }}>{children}</Text> : null;
}
export function Field({ label, hint, error, right, style, ...p }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={style}>
      <Label hint={hint}>{label}</Label>
      <View style={fieldBox(focus, error)}>
        <TextInput
          aria-label={label} accessibilityLabel={label} placeholderTextColor="#737C8A"
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={[{ flex: 1, minWidth: 0, fontFamily: F.body, fontSize: 16, color: C.text, paddingVertical: 12 }, Platform.OS === "web" && { outlineStyle: "none" }]}
          {...p}
        />
        {right}
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

export function Stepper({ value, onChange, min = 0, max = 50, format = String, label }) {
  const btn = (icon, d, name) => {
    const off = value + d < min || value + d > max;
    return (
      <Pressable role="button" aria-label={name} accessibilityLabel={name} disabled={off} onPress={() => onChange(value + d)}
        style={({ hovered }) => ({ width: 40, height: 38, alignItems: "center", justifyContent: "center", backgroundColor: hovered ? C.panel : "transparent", opacity: off ? 0.3 : 1 })}>
        <Ionicons name={icon} size={18} color={C.ink} />
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", borderWidth: 1, borderColor: C.line, borderRadius: R.button, backgroundColor: "#fff" }}>
      {btn("remove", -1, `Fewer ${label}`)}
      <Text aria-live="polite" style={{ fontFamily: F.medium, fontSize: 14, color: C.text, minWidth: 64, textAlign: "center" }}>{format(value)}</Text>
      {btn("add", 1, `More ${label}`)}
    </View>
  );
}

export function Empty({ title, body, action }) {
  return (
    <View style={{ backgroundColor: C.panel, borderRadius: R.panel, padding: 28, gap: 6, alignItems: "flex-start" }}>
      <T v="h2">{title}</T>
      <T style={{ color: C.slate, maxWidth: 460 }}>{body}</T>
      {action ? <View style={{ marginTop: 12 }}>{action}</View> : null}
    </View>
  );
}
