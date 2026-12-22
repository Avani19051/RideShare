// The RideShare jeep on a Punjab road, under the sky the ride leaves in.
// Each rider in the group is one head in the jeep.
import React, { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient as SvgGradient, Path, Polygon, Rect, Stop } from "react-native-svg";
import { SKY } from "../theme";

const TILE = 640;
const SHIRTS = ["#0B7F3C", "#F2B134", "#3B6FD4", "#8A2C6A"];
const SEATS = [101, 78, 50, 30]; // front to back

function Wheel({ size, spin }) {
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}rad` }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, a]}>
      <Svg width={size} height={size} viewBox="-16 -16 32 32">
        <Circle r="15" fill="#17181C" />
        <Circle r="8.500" fill="#C9CED6" />
        {[0, 72, 144, 216, 288].map((d) => <Line key={d} x1="0" y1="0" x2="0" y2="-8" stroke="#5C626E" strokeWidth="2.800" transform={`rotate(${d})`} />)}
        <Circle r="2.600" fill="#3A3E47" />
      </Svg>
    </Animated.View>
  );
}

export function Jeep({ width = 150, dist, night, riders = 0 }) {
  const k = width / 200;
  const spin = useDerivedValue(() => (dist ? dist.value / (15 * k) : 0));
  const wheel = 32 * k;
  return (
    <View style={{ width, height: 88 * k }}>
      {night ? (
        <Svg width={170 * k} height={60 * k} viewBox="0 0 170 60" style={{ position: "absolute", left: 188 * k, top: 26 * k }}>
          <Defs><SvgGradient id="beam" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#FFF3C4" stopOpacity="0.75" /><Stop offset="1" stopColor="#FFF3C4" stopOpacity="0" /></SvgGradient></Defs>
          <Polygon points="0,20 170,2 170,56 0,28" fill="url(#beam)" />
        </Svg>
      ) : null}
      <Svg width={width} height={88 * k} viewBox="0 0 200 88">
        <Ellipse cx="100" cy="85" rx="94" ry="3" fill="#000" opacity="0.28" />
        <Path d="M22 42V12H66V42" fill="none" stroke="#26282E" strokeWidth="4" strokeLinejoin="round" />
        {SEATS.slice(0, Math.min(riders, 4)).map((x, i) => (
          <G key={x}>
            <Path d={`M${x - 10} 48V38Q${x - 10} 30 ${x} 30Q${x + 10} 30 ${x + 10} 38V48Z`} fill={SHIRTS[i]} />
            <Circle cx={x} cy="21" r="8" fill={["#B97F56", "#8F5B3A", "#D09B73", "#A86F48"][i]} />
            <Path d={`M${x - 8.6} 22Q${x - 9} 11.500 ${x} 11.500Q${x + 8} 11.500 ${x + 8} 18Q${x + 2} 16.500 ${x - 3} 18Q${x - 5} 20 ${x - 5} 25Q${x - 8} 25 ${x - 8.6} 22Z`} fill="#1C1614" />
          </G>
        ))}
        <Path d="M124 44L115 14" stroke="#26282E" strokeWidth="4" strokeLinecap="round" />
        <Path d="M4 34H9V60H4Z" fill="#17181C" />
        <Path d="M10 40H86Q92 40 94 46Q96 51 102 51H112Q118 51 119 45L120 41H182Q190 41 190 49V66H10Z" fill="#D12F3A" />
        <Path d="M10 56H190V68Q190 70 187 70H13Q10 70 10 67Z" fill="#A5202B" />
        <Rect x="130" y="46" width="36" height="2.600" rx="1.300" fill="#A5202B" />
        <Rect x="184" y="47" width="8" height="10" rx="3" fill="#FFF3C4" />
        <Rect x="8" y="46" width="5" height="8" rx="1.500" fill="#FF8A7A" />
        <Rect x="180" y="64" width="16" height="6" rx="2" fill="#26282E" />
        <Path d="M24 70A20 20 0 0 1 64 70Z" fill="#17181C" />
        <Path d="M136 70A20 20 0 0 1 176 70Z" fill="#17181C" />
      </Svg>
      <View style={{ position: "absolute", left: 28 * k, top: 54 * k }}><Wheel size={wheel} spin={spin} /></View>
      <View style={{ position: "absolute", left: 140 * k, top: 54 * k }}><Wheel size={wheel} spin={spin} /></View>
    </View>
  );
}

// Eucalyptus and shisham along the road, with a tube-well hut: one repeating strip.
const TREES = [[30, 1], [74, 0.72], [150, 1.1], [236, 0.8], [270, 1], [398, 0.7], [440, 1.15], [520, 0.85], [596, 0.95]];
const Trees = memo(function Trees({ color, h }) {
  return (
    <Svg width={TILE} height={h} viewBox="0 0 640 100" preserveAspectRatio="none">
      <Rect x="318" y="74" width="34" height="26" fill={color} opacity="0.85" />
      <Polygon points="312,75 335,62 358,75" fill={color} />
      {TREES.map(([x, s], i) => (
        <G key={x} transform={`translate(${x} 100) scale(${s})`} fill={color}>
          <Rect x="-1.500" y="-46" width="3" height="46" />
          {i % 2 ? <Ellipse cx="0" cy="-52" rx="19" ry="21" /> : (
            <><Ellipse cx="0" cy="-64" rx="9" ry="23" /><Ellipse cx="-7" cy="-48" rx="8" ry="14" /><Ellipse cx="8" cy="-43" rx="8" ry="13" /></>
          )}
        </G>
      ))}
    </Svg>
  );
});
const Dashes = memo(function Dashes() {
  return (
    <View style={{ width: TILE, flexDirection: "row" }}>
      {Array.from({ length: 8 }, (_, i) => <View key={i} style={{ width: 40, marginRight: 40, height: 2, backgroundColor: "#fff", opacity: 0.7 }} />)}
    </View>
  );
});

function Strip({ dist, rate, tiles, style, children }) {
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: -((dist.value * rate) % TILE) }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, flexDirection: "row", width: TILE * tiles }, style, a]}>
      {Array.from({ length: tiles }, (_, i) => <React.Fragment key={i}>{children}</React.Fragment>)}
    </Animated.View>
  );
}

const STARS = [[8, 18], [17, 38], [26, 12], [34, 30], [45, 16], [53, 36], [61, 10], [70, 34], [90, 44], [95, 12]];

/**
 * @param sky      "dawn" | "day" | "dusk" | "night"
 * @param driving  whether the jeep is moving; it eases in and out of speed
 * @param jeepX    0..1, where the jeep sits across the scene
 */
export default function Scene({ sky = "day", height, driving = false, riders = 0, jeepWidth = 130, jeepX = 0.5, style, children }) {
  const c = SKY[sky];
  const [w, setW] = useState(0);
  const still = useReducedMotion();
  const dist = useSharedValue(0);
  const speed = useSharedValue(0);
  const target = useSharedValue(0);

  const frame = useFrameCallback((f) => {
    const dt = Math.min(f.timeSincePreviousFrame ?? 16, 48) / 1000;
    speed.value += (target.value - speed.value) * Math.min(1, dt * 2.4);
    dist.value += speed.value * dt;
  }, false);

  useEffect(() => {
    if (still) return;
    target.value = driving ? 190 : 0;
    if (driving) { frame.setActive(true); return; }
    const t = setTimeout(() => frame.setActive(false), 2600); // let it roll to a stop
    return () => clearTimeout(t);
  }, [driving, still]); // eslint-disable-line react-hooks/exhaustive-deps

  const road = Math.max(18, height * 0.13);
  const field = Math.max(12, height * 0.09);
  const trees = height * 0.3;
  const orb = Math.max(30, height * 0.24);
  const tiles = useMemo(() => Math.ceil((w || TILE) / TILE) + 1, [w]);

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height, overflow: "hidden", backgroundColor: c.sky[1] }, style]}>
      <View aria-hidden style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}>
        <LinearGradient colors={c.sky} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: road + field }} />
        {sky === "night" ? STARS.map(([x, y]) => (
          <View key={x} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: "#fff", opacity: 0.8 }} />
        )) : null}
        <View style={{ position: "absolute", left: `${c.orbX * 100}%`, top: height * c.orbY - orb / 2, width: orb, height: orb, marginLeft: -orb / 2 }}>
          <View style={{ position: "absolute", top: -orb * 0.45, left: -orb * 0.45, width: orb * 1.9, height: orb * 1.9, borderRadius: orb, backgroundColor: c.orb, opacity: 0.18 }} />
          <View style={{ width: orb, height: orb, borderRadius: orb / 2, backgroundColor: c.orb }} />
        </View>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: road + field, height: height * 0.07, backgroundColor: c.far }} />
        <Strip dist={dist} rate={0.35} tiles={tiles} style={{ bottom: road + field - 1 }}><Trees color={c.tree} h={trees} /></Strip>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: road, height: field, backgroundColor: c.field }} />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: road, backgroundColor: c.road }} />
        <Strip dist={dist} rate={1} tiles={tiles} style={{ bottom: road * 0.32 }}><Dashes /></Strip>
        <View style={{ position: "absolute", bottom: road * 0.5, left: `${jeepX * 100}%`, marginLeft: -jeepWidth / 2 }}>
          <Jeep width={jeepWidth} dist={dist} night={sky === "night"} riders={riders} />
        </View>
      </View>
      {children}
    </View>
  );
}
