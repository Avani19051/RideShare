// A map tile lying on the table: Patiala, three cities, and the roads between.
// The tile is one tilted plane; pins and the jeep stand upright on it, so their
// screen position is worked out from the same tilt.
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { BRAND, F } from "../theme";
import { Jeep } from "./Scene";
import { T } from "./ui";

const SIZE = 1000;
const EYE = 1500;
export const TILT = { x: 50, z: -20 };
const PLACES = { Patiala: [-215, 95], Chandigarh: [215, -235], Delhi: [300, 330], Amritsar: [-330, -290] };
const AnimatedPath = Animated.createAnimatedComponent(Path);

// Quadratic roads out of Patiala: [end, bend]
const ROADS = [["Chandigarh", [-20, -170], 590], ["Delhi", [40, 110], 590], ["Amritsar", [-390, -90], 430]];

/** Plane point -> offset on screen from the plane's centre. */
export function project(x, y, tx, tz, s) {
  "worklet";
  const a = (tz * Math.PI) / 180, b = (tx * Math.PI) / 180;
  const px = s * (x * Math.cos(a) - y * Math.sin(a)), py = s * (x * Math.sin(a) + y * Math.cos(a));
  const f = EYE / (EYE - py * Math.sin(b));
  return { x: px * f, y: py * Math.cos(b) * f, f };
}

function Road({ to, bend, length, draw }) {
  const [x0, y0] = PLACES.Patiala, [x1, y1] = PLACES[to];
  const d = `M${x0 + 500} ${y0 + 500}Q${bend[0] + 500} ${bend[1] + 500} ${x1 + 500} ${y1 + 500}`;
  const p = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - draw.value) }));
  return (
    <>
      <Path d={d} stroke="#fff" strokeWidth="26" fill="none" strokeLinecap="round" />
      <AnimatedPath d={d} stroke={BRAND.red} strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={`${length} ${length}`} animatedProps={p} />
    </>
  );
}

const BLOCKS = [[90, 110, 90, 60], [330, 60, 70, 110], [610, 90, 60, 60], [820, 330, 110, 70], [120, 760, 130, 80], [420, 830, 80, 90], [560, 640, 70, 50], [860, 600, 60, 90], [60, 460, 70, 60]];
function Tile({ draw }) {
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 1000 1000">
      <Rect width="1000" height="1000" fill={BRAND.map} />
      {Array.from({ length: 12 }, (_, i) => (
        <React.Fragment key={i}>
          <Path d={`M${i * 90 + 5} 0V1000`} stroke={BRAND.mapLine} strokeWidth="2" />
          <Path d={`M0 ${i * 90 + 5}H1000`} stroke={BRAND.mapLine} strokeWidth="2" />
        </React.Fragment>
      ))}
      <Path d="M-20 690C180 640 260 900 520 760S820 800 1020 700" stroke="#C6DCE2" strokeWidth="44" fill="none" />
      <Path d="M0 250L1000 120M640 0L760 1000M0 900L420 0" stroke="#fff" strokeWidth="18" fill="none" />
      {BLOCKS.map(([x, y, w, h]) => <Rect key={`${x}${y}`} x={x} y={y} width={w} height={h} rx="8" fill="#E7DBCC" />)}
      {ROADS.map(([to, bend, length]) => <Road key={to} to={to} bend={bend} length={length} draw={draw} />)}
      {Object.values(PLACES).map(([x, y]) => <Circle key={x} cx={x + 500} cy={y + 500} r="17" fill="#fff" stroke={BRAND.pin} strokeWidth="8" />)}
    </Svg>
  );
}

function Pin({ name, main, tx, tz, s, cx, cy, drop, size }) {
  const [x, y] = PLACES[name];
  const a = useAnimatedStyle(() => {
    const p = project(x, y, tx.value, tz.value, s.value);
    const up = 1 - drop.value;
    return {
      opacity: interpolate(drop.value, [0, 0.25], [0, 1], "clamp"),
      transform: [{ translateX: cx.value + p.x - size / 2 }, { translateY: cy.value + p.y - size * 1.36 - up * 160 }],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: size, alignItems: "center" }, a]}>
      <Svg width={size} height={size * 1.36} viewBox="0 0 50 68">
        <Path d="M25 65C22 56 4 42 4 24A21 21 0 0 1 46 24C46 42 28 56 25 65Z" fill={main ? BRAND.pin : BRAND.red} stroke="#fff" strokeWidth="3.500" />
        <Circle cx="25" cy="24" r="8.500" fill={main ? BRAND.dot : "#fff"} />
      </Svg>
      <View style={{ position: "absolute", top: size * 1.4, backgroundColor: "#fff", borderRadius: 4, paddingHorizontal: 7, paddingVertical: 1 }}>
        <T numberOfLines={1} style={{ fontFamily: F.bold, fontSize: Math.max(11, size * 0.3), lineHeight: Math.max(16, size * 0.42), color: BRAND.pin }}>{name}</T>
      </View>
    </Animated.View>
  );
}

/** The tilted tile plus whatever stands on it. All arguments are shared values. */
export function MapTable({ tx, tz, s, cx, cy, draw, drop, pinSize = 44, names = Object.keys(PLACES), children, onTop }) {
  const plane = useAnimatedStyle(() => ({
    transform: [{ translateX: cx.value - SIZE / 2 }, { translateY: cy.value - SIZE / 2 }, { perspective: EYE }, { rotateX: `${tx.value}deg` }, { rotateZ: `${tz.value}deg` }, { scale: s.value }],
  }));
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { overflow: "hidden", pointerEvents: "none" }]}>
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE }, plane]}>
        <View style={{ position: "absolute", top: 34, left: -26, width: SIZE, height: SIZE, borderRadius: 44, backgroundColor: "#000", opacity: 0.22 }} />
        <View style={{ width: SIZE, height: SIZE, borderRadius: 44, overflow: "hidden" }}><Tile draw={draw} /></View>
        {children}
      </Animated.View>
      {names.map((n) => <Pin key={n} name={n} main={n === "Patiala"} tx={tx} tz={tz} s={s} cx={cx} cy={cy} drop={drop} size={n === "Patiala" ? pinSize * 1.35 : pinSize} />)}
      {onTop}
    </View>
  );
}

/** Resting version for the login page, with the jeep running Patiala to Chandigarh. */
export default function RoadMap({ width, height, cx: fx, cy: fy, scale, drive }) {
  const still = useReducedMotion();
  const tx = useSharedValue(TILT.x), tz = useSharedValue(TILT.z), one = useSharedValue(1);
  const s = useSharedValue(scale), cx = useSharedValue(width * fx), cy = useSharedValue(height * fy);
  const trip = useSharedValue(still ? 0.5 : 0);
  const dist = useSharedValue(0);
  useEffect(() => { s.value = scale; cx.value = width * fx; cy.value = height * fy; }, [width, height, fx, fy, scale]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (still || !drive) return;
    trip.value = withRepeat(withDelay(700, withTiming(1, { duration: 6500, easing: Easing.inOut(Easing.quad) })), -1);
    dist.value = withRepeat(withTiming(900, { duration: 6500, easing: Easing.linear }), -1);
  }, [still, drive]); // eslint-disable-line react-hooks/exhaustive-deps

  const jw = 118 * scale + 26;
  const jeep = useAnimatedStyle(() => {
    const t = trip.value, u = 1 - t;
    const [x0, y0] = PLACES.Patiala, [x1, y1] = PLACES.Chandigarh, [bx, by] = ROADS[0][1];
    const p = project(u * u * x0 + 2 * u * t * bx + t * t * x1, u * u * y0 + 2 * u * t * by + t * t * y1, tx.value, tz.value, s.value);
    return {
      opacity: interpolate(t, [0, 0.08, 0.92, 1], [0, 1, 1, 0]),
      transform: [{ translateX: cx.value + p.x - jw / 2 }, { translateY: cy.value + p.y - jw * 0.42 }, { rotate: `${interpolate(t, [0, 1], [-24, -6])}deg` }, { scale: p.f }],
    };
  });
  return (
    <MapTable tx={tx} tz={tz} s={s} cx={cx} cy={cy} draw={one} drop={one} pinSize={26 + 18 * scale}
      onTop={drive ? <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, jeep]}><Jeep width={jw} dist={dist} riders={4} /></Animated.View> : null} />
  );
}
