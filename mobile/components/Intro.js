// Opening animation, after the launch film. A road draws itself to the RideShare
// name, then a phone lies on the map while three short lines play, then
// the camera flies into the phone and it becomes the login page.
// One clock (t, in ms) drives everything. Any tap or key skips ahead.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, Extrapolation, cancelAnimation, interpolate, runOnJS, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BRAND, C, F } from "../theme";
import { MapTable, TILT } from "./RoadMap";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { SeatRow } from "./People";
import { T, useWide } from "./ui";

let pending = true; // plays once per visit
export const introPending = () => pending;
export const skipIntro = () => { pending = false; };

const TITLE = 1700;            // road and wordmark, before the map
const DIVE = 6500, END = 7500; // measured from the start of the map
const LINES = [
  { from: 350, to: 2300, title: "No more rides\nwith strangers.", body: "Someone on campus is heading your way." },
  { from: 2450, to: 4350, title: "Know who\nyou ride with.", body: "See how you're connected before you join." },
  { from: 4500, to: DIVE, title: "Only for\nThapar students.", body: "Sign up with your @thapar.edu email." },
];
const EMAIL = "asharma_be26@thapar.edu";
const PW = 250, PH = 510;
const clamp = Extrapolation.CLAMP;
const RIDERS = [{ uid: 1, name: "Aarav Sharma" }, { uid: 2, name: "Isha Gill" }, { uid: 3, name: "Kabir Singh" }];

function Line({ t, line, wide }) {
  const a = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [line.from, line.from + 300, line.to - 200, line.to], [0, 1, 1, 0], clamp),
    transform: [{ translateY: interpolate(t.value, [line.from, line.from + 450], [22, 0], { extrapolateLeft: clamp, extrapolateRight: clamp, easing: Easing.out(Easing.cubic) }) }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0 }, a]}>
      <T style={{ fontFamily: F.displayBold, color: "#fff", fontSize: wide ? 52 : 34, lineHeight: wide ? 57 : 39, letterSpacing: wide ? -1.7 : -0.8 }}>{line.title}</T>
      <T style={{ color: BRAND.peach, fontSize: wide ? 21 : 16, lineHeight: wide ? 30 : 24, marginTop: wide ? 14 : 8 }}>{line.body}</T>
    </Animated.View>
  );
}

const Box = ({ children, focus }) => (
  <View style={{ height: 38, borderRadius: 6, borderWidth: focus ? 2 : 1, borderColor: focus ? BRAND.red : "#CFC4B8", justifyContent: "center", paddingHorizontal: 10, backgroundColor: "#fff" }}>{children}</View>
);
function Phone({ t, typed }) {
  const ride = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [4250, 4500], [1, 0], clamp) }));
  const login = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [4250, 4500], [0, 1], clamp) }));
  return (
    <View style={{ width: PW, height: PH, borderRadius: 38, backgroundColor: "#141416", padding: 9 }}>
      <View style={{ flex: 1, borderRadius: 30, overflow: "hidden", backgroundColor: "#fff" }}>
        <Animated.View style={[StyleSheet.absoluteFill, { padding: 18, paddingTop: 52, gap: 12, backgroundColor: C.panel }, ride]}>
          <T style={{ fontFamily: F.bold, fontSize: 14 }}>Friday, 5:30 PM</T>
          <View><T style={{ color: C.slate }}>Patiala to</T><T style={{ fontFamily: F.light, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, color: C.ink }}>Chandigarh</T></View>
          <SeatRow members={RIDERS} capacity={4} size={36} />
          <T style={{ fontFamily: F.medium, fontSize: 14, color: "#0A5F2E" }}>Aarav and Isha are going</T>
          <View style={{ height: 42, borderRadius: 4, backgroundColor: C.green, alignItems: "center", justifyContent: "center" }}><T style={{ fontFamily: F.bold, color: "#fff" }}>Join this ride</T></View>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { padding: 18, paddingTop: 62, gap: 12, backgroundColor: "#fff" }, login]}>
          <T style={{ fontFamily: F.displayBold, fontSize: 26, lineHeight: 34, color: BRAND.red, letterSpacing: -0.6, marginBottom: 6 }}>RideShare</T>
          <Box focus><T numberOfLines={1} style={{ fontSize: 13 }}>{EMAIL.slice(0, typed)}<T style={{ color: BRAND.red, fontSize: 13 }}>|</T></T></Box>
          <Box><T style={{ fontSize: 13, color: "#737C8A" }}>Password</T></Box>
          <View style={{ height: 40, borderRadius: 4, backgroundColor: BRAND.red, alignItems: "center", justifyContent: "center" }}><T style={{ fontFamily: F.bold, color: "#fff" }}>Log in</T></View>
        </Animated.View>
        <View style={{ position: "absolute", top: 10, alignSelf: "center", width: 74, height: 20, borderRadius: 10, backgroundColor: "#141416" }} />
      </View>
    </View>
  );
}

// The winding line from the film, sampled so the car badge can follow it.
const AnimatedPath = Animated.createAnimatedComponent(Path);
const STEPS = Array.from({ length: 61 }, (_, i) => i / 60);
const RX = STEPS.map((k) => 300 + Math.sin(k * Math.PI * 2.5) * 190 * Math.min(1, k * 3) * (1 - Math.max(0, k - 0.8) * 5));
const RY = STEPS.map((k) => -340 + k * 600);
const ROAD = `M${RX.map((x, i) => `${x.toFixed(1)} ${RY[i].toFixed(1)}`).join("L")}`;
const ROAD_LEN = RX.reduce((n, x, i) => (i ? n + Math.hypot(x - RX[i - 1], RY[i] - RY[i - 1]) : 0), 0);

function Title({ clock, w, h }) {
  const k = Math.min(1, w / 600), left = w / 2 - 300 * k, top = h * 0.44 - 260 * k;
  const go = useDerivedValue(() => Easing.inOut(Easing.quad)(interpolate(clock.value, [0, 950], [0.3, 1], clamp)));
  const road = useAnimatedProps(() => ({ strokeDashoffset: ROAD_LEN * (1 - go.value) }));
  const badge = useAnimatedStyle(() => ({ transform: [{ translateX: left + k * interpolate(go.value, STEPS, RX) - 30 }, { translateY: top + k * interpolate(go.value, STEPS, RY) - 30 }] }));
  const flood = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (Math.hypot(w, h) / 26) * Easing.in(Easing.cubic)(interpolate(clock.value, [1250, TITLE], [0, 1], clamp)) }] }));
  const name = useAnimatedStyle(() => ({ opacity: interpolate(clock.value, [500, 800], [0, 1], clamp), transform: [{ translateY: interpolate(clock.value, [500, 850], [18, 0], clamp) }] }));
  const all = useAnimatedStyle(() => ({ opacity: interpolate(clock.value, [TITLE, TITLE + 120], [1, 0], clamp) }));
  return (
    <Animated.View aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: BRAND.cream, overflow: "hidden", pointerEvents: "none" }, all]}>
      <Svg width={600 * k} height={700 * k} viewBox="0 -340 600 700" style={{ position: "absolute", left, top: top - 340 * k }}>
        <AnimatedPath d={ROAD} stroke={BRAND.deep} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${ROAD_LEN} ${ROAD_LEN}`} animatedProps={road} />
      </Svg>
      <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: top + 260 * k + 46 }, name]}>
        <T style={{ textAlign: "center", fontFamily: F.displayBold, fontSize: 60 * Math.max(0.8, k), lineHeight: 72, letterSpacing: -2, color: C.ink }}>Ride<T style={{ fontFamily: F.displayBold, fontSize: 60 * Math.max(0.8, k), letterSpacing: -2, color: BRAND.red }}>Share</T></T>
      </Animated.View>
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: 60, height: 60, alignItems: "center", justifyContent: "center" }, badge]}>
        <Animated.View style={[{ position: "absolute", width: 60, height: 60, borderRadius: 30, backgroundColor: BRAND.red }, flood]} />
        <Ionicons name="car" size={32} color={BRAND.cream} />
      </Animated.View>
    </Animated.View>
  );
}

/** @param landX 0..1, where across the page the login form sits */
export default function Intro({ landX, onDone }) {
  const still = useReducedMotion();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const clock = useSharedValue(0);
  const t = useDerivedValue(() => clock.value - TITLE);
  const [typed, setTyped] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  const finish = useCallback(() => { skipIntro(); done.current(); }, []);

  const skip = useCallback(() => {
    if (clock.value >= TITLE + DIVE) return;
    cancelAnimation(clock);
    clock.value = TITLE + DIVE;
    clock.value = withTiming(TITLE + END, { duration: 600, easing: Easing.linear }, (ok) => { if (ok) runOnJS(finish)(); });
  }, [finish, clock]);

  useEffect(() => {
    if (still) { finish(); return; }
    clock.value = withTiming(TITLE + END, { duration: TITLE + END, easing: Easing.linear }, (ok) => { if (ok) runOnJS(finish)(); });
    if (Platform.OS !== "web") return;
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [still, finish, skip, clock]);

  useAnimatedReaction(
    () => Math.round(interpolate(t.value, [4700, 5900], [0, EMAIL.length], clamp)),
    (n, prev) => { if (n !== prev) runOnJS(setTyped)(n); },
  );

  const s0 = wide ? Math.min(0.74, h / 1080, w / 1720) : Math.min(0.66, h / 1250);
  const x0 = w * (wide ? 0.75 : 0.52), y0 = h * (wide ? 0.56 : 0.66);
  const s1 = wide ? 1.7 : w / (PW - 18);
  const arrive = useDerivedValue(() => Easing.out(Easing.cubic)(interpolate(t.value, [0, 1300], [0, 1], clamp)));
  const dive = useDerivedValue(() => Easing.inOut(Easing.cubic)(interpolate(t.value, [DIVE, END - 150], [0, 1], clamp)));
  const drift = useDerivedValue(() => interpolate(t.value, [0, DIVE], [-7, 7], clamp)); // slow camera orbit
  const tx = useDerivedValue(() => interpolate(arrive.value, [0, 1], [74, TILT.x]) * (1 - dive.value));
  const tz = useDerivedValue(() => (TILT.z - 14 * (1 - arrive.value) + drift.value) * (1 - dive.value));
  const s = useDerivedValue(() => interpolate(dive.value, [0, 1], [s0 * (0.7 + 0.3 * arrive.value), s1]));
  const cx = useDerivedValue(() => interpolate(dive.value, [0, 1], [x0, w * landX]));
  const cy = useDerivedValue(() => interpolate(dive.value, [0, 1], [y0 + (1 - arrive.value) * h * 0.7, h / 2]));
  const drop = useDerivedValue(() => Easing.out(Easing.back(1.8))(interpolate(t.value, [1000, 1650], [0, 1], clamp)) * (1 - interpolate(dive.value, [0, 0.25], [0, 1], clamp)));
  const draw = useDerivedValue(() => Easing.inOut(Easing.quad)(interpolate(t.value, [1500, 3000], [0, 1], clamp)));

  const all = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [END - 450, END], [1, 0], clamp) }));
  const phone = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [500, 800], [0, 1], clamp),
    transform: [{ scale: 1 + 0.35 * (1 - Easing.out(Easing.cubic)(interpolate(t.value, [500, 1250], [0, 1], clamp))) }],
  }));
  const chrome = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [DIVE, DIVE + 200], [1, 0], clamp) }));

  if (still) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 10, backgroundColor: BRAND.red }, all]}>
      <Pressable aria-label="Skip the intro" role="button" onPress={skip} style={StyleSheet.absoluteFill}>
        <MapTable tx={tx} tz={tz} s={s} cx={cx} cy={cy} draw={draw} drop={drop} pinSize={wide ? 46 : 32}>
          <Animated.View style={[{ position: "absolute", left: 500 - PW / 2, top: 500 - PH / 2 }, phone]}>
            <View style={{ position: "absolute", top: 16, left: -14, width: PW, height: PH, borderRadius: 38, backgroundColor: "#000", opacity: 0.28 }} />
            <Phone t={t} typed={typed} />
          </Animated.View>
        </MapTable>
        <View style={{ position: "absolute", left: wide ? w * 0.06 : 24, right: 24, top: wide ? h * 0.36 : insets.top + 78 }}>
          {LINES.map((l) => <Line key={l.from} t={t} line={l} wide={wide} />)}
        </View>
        <Animated.View style={[{ position: "absolute", top: insets.top + 18, left: wide ? w * 0.06 : 24, right: wide ? 32 : 24, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, chrome]}>
          <T style={{ fontFamily: F.displayBold, fontSize: 21, lineHeight: 28, color: "#fff", letterSpacing: -0.4 }}>RideShare</T>
          <T style={{ fontFamily: F.bold, fontSize: 15, color: "#fff", paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.55)", borderRadius: 4 }}>Skip</T>
        </Animated.View>
        <Title clock={clock} w={w} h={h} />
      </Pressable>
    </Animated.View>
  );
}
