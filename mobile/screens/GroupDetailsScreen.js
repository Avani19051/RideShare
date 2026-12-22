import React, { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, friendlyError, getUser } from "../lib/api";
import { dayLabel, firstName, isWomenOnly, plural, skyFor, timeLabel, toDate } from "../lib/format";
import { confirm, toast } from "../components/Feedback";
import Page from "../components/Page";
import { DegreeTag, LinkChain, PersonRow, SeatRow, Status, linkText } from "../components/People";
import { WomenTag } from "../components/RideCard";
import Scene from "../components/Scene";
import Stage, { HAS_3D } from "../components/Stage";
import { Button, IconButton, T, useWide } from "../components/ui";
import { C, F, R, SKY } from "../theme";

const ids = (a) => new Set((a || []).map((u) => Number(u.uid)));

function Plate({ number }) {
  return (
    <View aria-label={`Number plate ${number}`} style={{ alignSelf: "flex-start", borderWidth: 2, borderColor: C.ink, borderRadius: 5, backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 4 }}>
      <T style={{ fontFamily: F.displayBold, fontSize: 19, lineHeight: 25, letterSpacing: 1.6, color: C.ink }}>{number}</T>
    </View>
  );
}

function RouteLine({ stops }) {
  return (
    <View>
      {stops.map((s, i) => {
        const end = i === 0 || i === stops.length - 1;
        return (
          <View key={`${s}${i}`} style={{ flexDirection: "row", gap: 14, minHeight: i === stops.length - 1 ? 26 : 46 }}>
            <View style={{ width: 16, alignItems: "center" }}>
              <View style={{ marginTop: 5, width: end ? 14 : 10, height: end ? 14 : 10, borderRadius: 7, borderWidth: 3, borderColor: C.green, backgroundColor: i === stops.length - 1 ? C.green : "#fff" }} />
              {i < stops.length - 1 ? <View style={{ flex: 1, width: 3, backgroundColor: C.green, opacity: 0.35, marginTop: 2, marginBottom: -3 }} /> : null}
            </View>
            <T style={{ fontFamily: end ? F.bold : F.body, fontSize: end ? 17 : 15, lineHeight: 24 }}>{s}</T>
          </View>
        );
      })}
    </View>
  );
}

/** The destination in giant type, with the group's jeep parked in front of it. */
function GroupHero({ ride, user, stage, onBack, wide, top }) {
  const { width } = useWindowDimensions();
  const [flat, setFlat] = useState(!HAS_3D);
  const sky = skyFor(ride.departure_date);
  const c = SKY[sky];
  const night = sky === "night";
  const members = ride.members || [];
  const dest = ride.dest || ride.route?.[ride.route.length - 1] || "";
  const height = wide ? 470 : 340;
  const size = Math.min(wide ? 270 : 170, (Math.min(width, 1400) * (wide ? 0.86 : 0.92)) / Math.max(4, dest.length) / 0.47);
  const word = (
    <T aria-hidden numberOfLines={1} style={{ fontFamily: F.poster, fontSize: size, lineHeight: size * 1.25, color: night ? "#fff" : C.ink, textTransform: "uppercase", textAlign: "center" }}>{dest}</T>
  );
  const chrome = (
    <View style={{ position: "absolute", top: top + 16, left: wide ? 32 : 18 }}>
      <IconButton icon="arrow-back" label="Back" onPress={onBack} />
    </View>
  );
  if (flat) {
    return (
      <Scene sky={sky} height={height} riders={members.length} jeepWidth={wide ? 300 : 210}>
        <View style={{ position: "absolute", left: 0, right: 0, top: height * 0.2 }}>{word}</View>{chrome}
      </Scene>
    );
  }
  return (
    <View style={{ height, overflow: "hidden", backgroundColor: c.sky[1] }}>
      <LinearGradient colors={c.sky} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.2, backgroundColor: c.road }} />
      <View style={{ position: "absolute", left: 0, right: 0, top: wide ? height * 0.42 - size * 0.62 : height * 0.36 - size * 0.62 }}>{word}</View>
      <Stage ref={stage} mode="group" capacity={ride.capacity} riders={members.map((m) => ({ id: Number(m.uid), you: Number(m.uid) === Number(user?.uid) }))} onFail={() => setFlat(true)} />
      {chrome}
    </View>
  );
}

export default function GroupDetailsScreen({ route, navigation }) {
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const stage = useRef(null);
  const [ride, setRide] = useState(route.params?.group || {});
  const [user, setUser] = useState(null);
  const [conn, setConn] = useState({ connections: new Set(), outgoing: new Set(), incoming: new Set(), ready: false });
  const [busy, setBusy] = useState(null);
  const gid = ride.gid;

  const refresh = useCallback(async () => {
    if (!gid) return;
    const [g, c] = await Promise.all([api(`/groups/${gid}`), api("/connections/me")]);
    if (g.ok && g.data.group) setRide(g.data.group);
    if (c.ok) setConn({ connections: ids(c.data.connections), outgoing: ids(c.data.outgoing), incoming: ids(c.data.incoming), ready: true });
  }, [gid]);
  useEffect(() => { getUser().then(setUser); refresh(); }, [refresh]);

  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace("Main"));
  const members = ride.members || [];
  const uid = Number(user?.uid);
  const owner = !!user && Number(ride.created_by) === uid;
  const member = members.some((m) => Number(m.uid) === uid);
  const host = members.find((m) => Number(m.uid) === Number(ride.created_by));
  const past = toDate(ride.departure_date) && toDate(ride.departure_date) < new Date();
  const full = ride.seats_left <= 0;
  const linkOf = new Map((ride.mutual_friends || []).map((f) => [Number(f.uid), f]));
  const d = ride.driver || {};
  const hasCar = d.name || d.phone || d.car_model || d.car_number;

  async function run(key, path, body, method = "POST") {
    setBusy(key);
    const r = await api(path, { method, body });
    setBusy(null);
    if (!r.ok && !r.expired) toast(friendlyError(r), "error");
    return r;
  }
  async function join() {
    const r = await run("join", "/join-group", { gid: Number(gid) });
    if (!r.ok) return refresh();
    if (r.data.group) setRide(r.data.group);
    toast(`You're going to ${ride.dest}.`);
  }
  async function leave() {
    if (!(await confirm({ title: "Leave this ride?", body: "Your seat opens up for someone else.", action: "Leave ride", cancel: "Stay", danger: true }))) return;
    const r = await run("leave", "/leave-group", { gid: Number(gid) });
    if (r.ok) { toast("You left the ride."); refresh(); }
  }
  async function remove() {
    const others = members.length - 1;
    if (!(await confirm({ title: "Delete this ride?", body: others > 0 ? `${plural(others, "other rider")} will lose this ride. This can't be undone.` : "This can't be undone.", action: "Delete ride", cancel: "Keep it", danger: true }))) return;
    const r = await run("delete", `/groups/${gid}`, undefined, "DELETE");
    if (r.ok) { toast("Ride deleted."); back(); }
  }
  async function connect(m) {
    const r = await run(`c${m.uid}`, "/connections", { other_uid: m.uid });
    if (r.ok) { toast(r.data.status === "accepted" ? `You and ${firstName(m.name)} are connected.` : `Request sent to ${firstName(m.name)}.`); refresh(); }
  }
  async function respond(m, action) {
    const r = await run(`c${m.uid}`, "/connections/respond", { from_uid: m.uid, action });
    if (r.ok) { toast(action === "accept" ? `You and ${firstName(m.name)} are connected.` : "Request declined."); refresh(); }
  }

  const cta = !user || past ? null : owner
    ? <Button kind="danger" icon="trash-outline" title="Delete ride" loading={busy === "delete"} onPress={remove} />
    : member ? <Button kind="light" icon="exit-outline" title="Leave ride" loading={busy === "leave"} onPress={leave} />
      : <Button title={full ? "This ride is full" : "Join this ride"} disabled={full} loading={busy === "join"} onPress={join} />;

  const summary = (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <SeatRow members={members} capacity={ride.capacity} size={36} max={wide ? 6 : 5} bg={wide ? C.panel : "#fff"} />
        <T v="strong">{full ? "Full" : `${plural(ride.seats_left ?? 0, "seat")} left`}</T>
      </View>
      {past ? <T style={{ color: C.slate }}>This ride has already left.</T> : cta}
      {member && !past ? <Status icon="checkmark-circle" color={C.green} label={owner ? "You're offering this ride" : "You're going"} /> : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      <ScrollView scrollEventThrottle={16} onScroll={(e) => stage.current?.setScroll(e.nativeEvent.contentOffset.y)} contentContainerStyle={{ paddingBottom: 56 }}>
        <GroupHero ride={ride} user={user} stage={stage} onBack={back} wide={wide} top={insets.top} />
        <Page max={1020} style={{ paddingTop: wide ? 36 : 24, flexDirection: wide ? "row" : "column", gap: wide ? 56 : 32, alignItems: wide ? "flex-start" : "stretch" }}>
          <View style={{ flex: wide ? 1.7 : undefined, gap: 32 }}>
            <View style={{ gap: 8, alignItems: "flex-start" }}>
              <T v="hero" heading style={{ color: C.ink, fontSize: wide ? 34 : 27, lineHeight: wide ? 41 : 34 }}>{ride.start} to {ride.dest}</T>
              <T style={{ fontSize: 18, lineHeight: 26 }}>{dayLabel(ride.departure_date)}, {timeLabel(ride.departure_date)}</T>
              {host ? <T style={{ color: C.slate }}>Offered by {owner ? "you" : host.name}</T> : null}
              {isWomenOnly(ride) ? <WomenTag /> : null}
            </View>
            <RouteLine stops={ride.route || []} />
            <View>
              <T v="h2" heading style={{ marginBottom: 4 }}>Who&apos;s going</T>
              {members.map((m) => {
                const id = Number(m.uid), me = id === uid, link = linkOf.get(id), wait = busy === `c${m.uid}`;
                return (
                  <PersonRow key={m.uid} person={m} tag={me ? null : <DegreeTag friend={link} />}
                    line={[m.year != null ? `Year ${m.year}` : null, me ? "You" : link ? linkText(link) : null].filter(Boolean).join(", ")}
                    extra={me ? null : <LinkChain friend={link} />}>
                    {me || !conn.ready ? null : conn.connections.has(id) ? <Status icon="checkmark" color={C.green} label="Connected" />
                      : conn.outgoing.has(id) ? <Status icon="time-outline" label="Requested" />
                        : conn.incoming.has(id) ? (
                          <>
                            <Button small title="Accept" loading={wait} onPress={() => respond(m, "accept")} />
                            <Button small kind="light" title="Decline" disabled={wait} onPress={() => respond(m, "decline")} />
                          </>
                        ) : <Button small kind="light" icon="person-add-outline" title="Connect" aria-label={`Connect with ${m.name}`} loading={wait} onPress={() => connect(m)} />}
                  </PersonRow>
                );
              })}
              {!members.length ? <T style={{ color: C.slate }}>No one has joined yet.</T> : null}
            </View>
          </View>

          <View style={{ flex: wide ? 1 : undefined, gap: 24 }}>
            {wide ? <View style={{ backgroundColor: C.panel, borderRadius: R.panel, padding: 22 }}>{summary}</View> : null}
            {hasCar ? (
              <View style={{ gap: 12 }}>
                <T v="h2" heading>Driver and car</T>
                {d.car_number ? <Plate number={d.car_number} /> : null}
                {d.car_model || d.name ? (
                  <View>{d.car_model ? <T v="strong">{d.car_model}</T> : null}{d.name ? <T style={{ color: C.slate }}>Driven by {d.name}</T> : null}</View>
                ) : null}
                {d.phone ? (
                  <Pressable role="link" onPress={() => Linking.openURL(`tel:${String(d.phone).replace(/[^+\d]/g, "")}`)} style={{ flexDirection: "row", gap: 8, alignItems: "center", minHeight: 44 }}>
                    <Ionicons name="call" size={18} color={C.green} />
                    <T style={{ fontFamily: F.bold, fontSize: 16, color: C.green }}>Call {d.phone}</T>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </Page>
      </ScrollView>
      {!wide ? <View style={{ borderTopWidth: 1, borderColor: C.line, backgroundColor: "#fff", padding: 16, paddingBottom: 16 + insets.bottom }}>{summary}</View> : null}
    </View>
  );
}
