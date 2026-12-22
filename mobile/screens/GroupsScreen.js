import React, { useCallback, useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, friendlyError, getUser } from "../lib/api";
import { TIMES, addDays, dayLabel, firstName, isWomenOnly, plural, sameDay, skyFor, toDate } from "../lib/format";
import CityField from "../components/CityPicker";
import DateField from "../components/DateField";
import Page, { useContentWidth } from "../components/Page";
import { RideGrid } from "../components/RideCard";
import Scene from "../components/Scene";
import Stage, { HAS_3D } from "../components/Stage";
import { Button, Chip, Empty, IconButton, Stepper, T, useWide } from "../components/ui";
import { C, F, R } from "../theme";

const has = (route, city) => route.findIndex((c) => c.toLowerCase() === city.toLowerCase());
const known = (g) => g.mutual_count || 0;

export default function GroupsScreen({ navigation }) {
  const wide = useWide();
  const width = useContentWidth();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState(null);
  const [rides, setRides] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [flat, setFlat] = useState(!HAS_3D);
  const [limit, setLimit] = useState(12);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [day, setDay] = useState(null);          // null = any day
  const [pickDay, setPickDay] = useState(false);
  const [time, setTime] = useState("any");
  const [seats, setSeats] = useState(0);         // 0 = any
  const [women, setWomen] = useState(false);
  const [people, setPeople] = useState(false);

  const [more, setMore] = useState(false);       // phones tuck the extra filters away

  const alive = useRef(true);
  const load = useCallback(async () => {
    setLoading(true);
    const r = await api("/search-groups", { method: "POST", body: {} });
    if (!alive.current || r.expired) return;
    setLoading(false);
    if (!r.ok) return setError(friendlyError(r));
    setError("");
    const now = Date.now();
    setRides((r.data.groups || [])
      .filter((g) => !g.departure_date || toDate(g.departure_date) >= now)
      .sort((a, b) => new Date(a.departure_date || 0) - new Date(b.departure_date || 0)));
  }, []);
  useFocusEffect(useCallback(() => {
    alive.current = true;
    getUser().then(setUser);
    load();
    return () => { alive.current = false; };
  }, [load]));

  const popular = useMemo(() => {
    const n = {};
    (rides || []).forEach((g) => [g.start, g.dest].forEach((c) => { if (c) n[c] = (n[c] || 0) + 1; }));
    return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 6);
  }, [rides]);

  const found = useMemo(() => {
    const slot = TIMES.find((t) => t.key === time);
    const list = (rides || []).filter((g) => {
      const route = g.route || [];
      const a = from ? has(route, from) : 0, b = to ? has(route, to) : route.length;
      if (a < 0 || b < 0 || a >= b) return false;
      const d = toDate(g.departure_date);
      if (day && (!d || !sameDay(d, day))) return false;
      if (time !== "any" && (!d || !slot.test(d.getHours()))) return false;
      if (seats && g.seats_left < seats) return false;
      if (women && !isWomenOnly(g)) return false;
      if (people && !known(g)) return false;
      return true;
    });
    // On a chosen route, rides with people you know come first, then the emptiest
    if (from || to) list.sort((x, y) => known(y) - known(x) || y.seats_left - x.seats_left);
    return list;
  }, [rides, from, to, day, time, seats, women, people]);

  const shown = found.slice(0, limit);
  const sections = useMemo(() => {
    if (from || to) return [{ title: null, rides: shown }];
    const out = [];
    shown.forEach((g) => {
      const title = dayLabel(g.departure_date);
      if (out[out.length - 1]?.title === title) out[out.length - 1].rides.push(g); else out.push({ title, rides: [g] });
    });
    return out;
  }, [shown, from, to]);

  const labels = useMemo(() => [...new Set((rides || []).map((g) => `${g.start} to ${g.dest}`))].slice(0, wide ? 5 : 3), [rides, wide]);
  const crew = useMemo(() => [{ id: "you", you: true }, { id: 2 }, { id: 3 }, { id: 4 }], []);
  const filtered = !!(from || to || day || time !== "any" || seats || women || people);
  const extra = [time !== "any", seats, women, people].filter(Boolean).length;
  function clear() { setFrom(""); setTo(""); setDay(null); setPickDay(false); setTime("any"); setSeats(0); setWomen(false); setPeople(false); }

  const turn = useSharedValue(0);
  const turned = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  function swap() { turn.value = withSpring(turn.value + 180, { damping: 13 }); setFrom(to); setTo(from); }

  const heroH = wide ? 380 : 270;
  const hello = (
    <Page style={{ paddingTop: (wide ? 52 : 26) + insets.top, pointerEvents: "none" }}>
      <T heading style={{ fontFamily: F.poster, fontSize: wide ? 68 : 40, lineHeight: wide ? 80 : 48, color: "#fff", textTransform: "uppercase", maxWidth: 560 }}>
        {user ? `Where to, ${firstName(user.name)}?` : "Where to?"}
      </T>
    </Page>
  );
  const today = new Date(), tomorrow = addDays(today, 1);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#fff" }} contentContainerStyle={{ paddingBottom: 56 }}
      refreshControl={<RefreshControl refreshing={loading && !!rides} onRefresh={load} />}>
      {flat ? <Scene sky={skyFor(new Date())} height={heroH} driving={loading} riders={4} jeepWidth={wide ? 210 : 140} jeepX={0.6}>{hello}</Scene> : (
        <View style={{ height: heroH, backgroundColor: "#060913", overflow: "hidden" }}>
          {hello}
          <Stage mode="road" riders={crew} labels={labels} onFail={() => setFlat(true)} />
        </View>
      )}

      <Page style={{ marginTop: wide ? -64 : -44 }}>
        <View style={{ backgroundColor: "#fff", borderRadius: R.panel, borderWidth: 1, borderColor: C.line, padding: wide ? 24 : 16, gap: 16 }}>
          <View style={{ flexDirection: wide ? "row" : "column", gap: wide ? 12 : 10, alignItems: wide ? "flex-end" : "stretch" }}>
            <CityField label="From" icon="ellipse-outline" value={from} onChange={setFrom} placeholder="Anywhere" anyLabel="Anywhere" popular={popular} exclude={to ? [to] : []} style={{ flex: wide ? 1 : undefined }} />
            <Animated.View style={[turned, wide ? { marginBottom: 6 } : { position: "absolute", right: 4, top: 68, zIndex: 2 }]}>
              <IconButton icon={wide ? "swap-horizontal" : "swap-vertical"} label="Swap From and To" bg={C.panel} size={wide ? 44 : 40} onPress={swap} />
            </Animated.View>
            <CityField label="To" icon="location-outline" value={to} onChange={setTo} placeholder="Anywhere" anyLabel="Anywhere" popular={popular} exclude={from ? [from] : []} style={{ flex: wide ? 1 : undefined }} />
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <Chip label="Any day" on={!day} onPress={() => { setDay(null); setPickDay(false); }} />
            <Chip label="Today" on={!!day && !pickDay && sameDay(day, today)} onPress={() => { setDay(today); setPickDay(false); }} />
            <Chip label="Tomorrow" on={!!day && !pickDay && sameDay(day, tomorrow)} onPress={() => { setDay(tomorrow); setPickDay(false); }} />
            <Chip label={wide ? "Pick a date" : "Date"} aria-label="Pick a date" icon={wide ? "calendar-outline" : undefined} on={pickDay} onPress={() => { setPickDay(true); setDay(day || today); }} />
          </View>
          {pickDay ? <DateField label="Leaving on" mode="date" value={day || today} onChange={setDay} style={{ maxWidth: 260 }} /> : null}

          {!wide ? <Chip label={more ? "Fewer filters" : extra ? `More filters (${extra} on)` : "More filters"} icon="options-outline" aria-expanded={more} onPress={() => setMore(!more)} /> : null}
          {wide || more ? <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {TIMES.map((t) => <Chip key={t.key} label={t.label} on={time === t.key} onPress={() => setTime(t.key)} />)}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <Stepper label="seats needed" value={seats} onChange={setSeats} max={10} format={(n) => (n ? plural(n, "seat") : "Any seats")} />
            <Chip label="With people I know" icon="people-outline" on={people} onPress={() => setPeople(!people)} />
            {user?.gender !== "M" ? <Chip label="Women only" icon="female" on={women} onPress={() => setWomen(!women)} /> : null}
          </View>
          </> : null}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 30, marginBottom: 4, minHeight: 44 }}>
          <View aria-live="polite" style={{ flexShrink: 1 }}>
            <T v="h2" heading>{rides ? `${plural(found.length, "ride")} ${filtered ? "found" : "coming up"}` : error ? "Rides" : "Loading rides…"}</T>
            {(from || to) && found.length > 1 ? <T v="small">Rides with people you know come first</T> : null}
          </View>
          {filtered ? <Button small kind="light" icon="close" title="Clear filters" onPress={clear} /> : null}
        </View>

        {error ? (
          <Empty title="Rides didn't load" body={error} action={<Button small kind="dark" title="Try again" loading={loading} onPress={load} />} />
        ) : !rides ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20, marginTop: 14 }}>
            {[0, 1, 2].slice(0, wide ? 3 : 1).map((i) => <View key={i} style={{ flexGrow: 1, flexBasis: 280, height: 350, borderRadius: R.panel, backgroundColor: C.panel }} />)}
          </View>
        ) : !found.length ? (
          <Empty title={filtered ? "No rides match yet" : "No rides coming up"}
            body={filtered ? "Try another day or fewer filters, or offer this ride yourself and let others join." : "Offer the first one and others can join you."}
            action={<Button small icon="add" title="Offer a ride" onPress={() => navigation.navigate("CreateTrip", { city: [from, to].find((c) => c && c !== "Patiala"), toPatiala: to === "Patiala" })} />} />
        ) : sections.map((s, i) => (
          <View key={s.title || i} style={{ marginTop: 14 }}>
            {s.title ? <T v="strong" heading style={{ marginBottom: 12, fontSize: 17 }}>{s.title}</T> : null}
            <RideGrid rides={s.rides} width={width} uid={user?.uid} onOpen={(g) => navigation.navigate("GroupDetails", { group: g })} />
          </View>
        ))}
        {found.length > limit ? (
          <View style={{ marginTop: 26, alignItems: "center" }}>
            <Button kind="light" title={`Show ${Math.min(12, found.length - limit)} more`} onPress={() => setLimit(limit + 12)} />
          </View>
        ) : null}
      </Page>
    </ScrollView>
  );
}
