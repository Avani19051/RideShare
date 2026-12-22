import React, { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, clearSession, friendlyError, getUser, publicApi } from "../lib/api";
import { firstName, plural } from "../lib/format";
import { confirm, toast } from "../components/Feedback";
import Page, { useContentWidth } from "../components/Page";
import { Avatar, PersonRow, Status } from "../components/People";
import { RideGrid } from "../components/RideCard";
import { Button, Chip, Empty, Segments, T, useWide } from "../components/ui";
import { C, F } from "../theme";

const NO_RIDES = { upcoming: [], past: [] };

export default function ProfileScreen({ navigation }) {
  const wide = useWide();
  const width = useContentWidth();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("joined");
  const [when, setWhen] = useState("upcoming");
  const [rides, setRides] = useState(null);
  const [people, setPeople] = useState(null);
  const [suggested, setSuggested] = useState([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setUser(await getUser());
    const [r, c, s] = await Promise.all([api("/my-rides"), api("/connections/me"), api("/connections/suggested")]);
    if (r.expired || c.expired) return;
    setError(r.ok && c.ok ? "" : friendlyError(r.ok ? c : r));
    if (r.ok) setRides({ created: r.data.created || NO_RIDES, joined: r.data.joined || NO_RIDES });
    if (c.ok) setPeople({ connections: c.data.connections || [], incoming: c.data.incoming || [], outgoing: c.data.outgoing || [] });
    if (s.ok) setSuggested(s.data.suggested || []);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  // You're seated in rides you offer, so keep those out of the joined list
  const mine = useMemo(() => {
    const notOwn = (l) => l.filter((g) => Number(g.created_by) !== Number(user?.uid));
    const j = rides?.joined || NO_RIDES;
    return { created: rides?.created || NO_RIDES, joined: { upcoming: notOwn(j.upcoming), past: notOwn(j.past) } };
  }, [rides, user]);
  const total = (x) => x.upcoming.length + x.past.length;
  const pending = useMemo(() => new Set([...(people?.outgoing || []), ...(people?.incoming || [])].map((u) => Number(u.uid))), [people]);
  const maybe = suggested.filter((u) => !pending.has(Number(u.uid)));

  async function act(u, path, body, done) {
    setBusy(u.uid);
    const r = await api(path, { method: "POST", body });
    setBusy(null);
    if (r.expired) return;
    if (!r.ok) return toast(friendlyError(r), "error");
    toast(done);
    load();
  }
  const respond = (u, action) => act(u, "/connections/respond", { from_uid: u.uid, action }, action === "accept" ? `You and ${firstName(u.name)} are connected.` : "Request declined.");
  const connect = (u) => act(u, "/connections", { other_uid: u.uid }, `Request sent to ${firstName(u.name)}.`);

  async function logout() {
    if (!(await confirm({ title: "Log out?", body: "Your rides and connections will be here when you come back.", action: "Log out" }))) return;
    const refreshToken = await AsyncStorage.getItem("refreshToken");
    if (refreshToken) publicApi("/logout", { method: "POST", body: { refreshToken } });
    await clearSession();
    navigation.getParent()?.reset({ index: 0, routes: [{ name: "Login" }] });
  }

  const list = tab === "people" ? [] : mine[tab][when];
  const line = (u) => (u.year != null ? `Year ${u.year}` : null);
  const Section = ({ title, children }) => <View style={{ marginTop: 28 }}><T v="h2" heading>{title}</T>{children}</View>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#fff" }} contentContainerStyle={{ paddingBottom: 64 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <View style={{ backgroundColor: C.panel, paddingTop: insets.top + (wide ? 44 : 24), paddingBottom: wide ? 36 : 24 }}>
        <Page style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
          <Avatar name={user?.name} uid={user?.uid} size={wide ? 84 : 60} />
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200 }}>
            <T v="hero" heading style={{ color: C.ink, fontSize: wide ? 34 : 26, lineHeight: wide ? 41 : 32 }}>{user?.name || " "}</T>
            <T style={{ color: C.slate }}>{user ? [user.year != null ? `Year ${user.year}` : null, user.roll_no || user.rollNo ? `Roll number ${user.roll_no || user.rollNo}` : null].filter(Boolean).join(", ") : " "}</T>
            <T style={{ color: C.slate }}>{user?.email || " "}</T>
          </View>
          <Button small kind="light" icon="log-out-outline" title="Log out" onPress={logout} />
        </Page>
      </View>

      <Page>
        <Segments value={tab} onChange={(t) => { setTab(t); setWhen("upcoming"); }} style={{ marginTop: 10 }}
          options={[
            { key: "joined", label: "Joined", count: rides ? total(mine.joined) : null },
            { key: "created", label: "Offered", count: rides ? total(mine.created) : null },
            { key: "people", label: "People", count: people ? people.connections.length : null, dot: !!people?.incoming.length },
          ]} />
        {error ? <View style={{ marginTop: 24 }}><Empty title="Some things didn't load" body={error} action={<Button small kind="dark" title="Try again" onPress={load} />} /></View> : null}

        {tab !== "people" && rides ? (
          <>
            <View style={{ flexDirection: "row", gap: 8, marginVertical: 20 }}>
              <Chip label={`Upcoming ${mine[tab].upcoming.length}`} on={when === "upcoming"} onPress={() => setWhen("upcoming")} />
              <Chip label={`Past ${mine[tab].past.length}`} on={when === "past"} onPress={() => setWhen("past")} />
            </View>
            {list.length ? <RideGrid rides={list} width={width} uid={user?.uid} onOpen={(g) => navigation.navigate("GroupDetails", { group: g })} /> : (
              <Empty title={when === "past" ? "No past rides" : tab === "joined" ? "You haven't joined a ride" : "You haven't offered a ride"}
                body={when === "past" ? "Rides move here once they've left." : tab === "joined" ? "Find one going your way and take a seat." : "Heading somewhere? Offer your empty seats."}
                action={when === "past" ? null : tab === "joined"
                  ? <Button small title="Find a ride" onPress={() => navigation.navigate("Groups")} />
                  : <Button small title="Offer a ride" onPress={() => navigation.navigate("CreateTrip")} />} />
            )}
          </>
        ) : null}

        {tab === "people" && people ? (
          <View style={{ maxWidth: 720 }}>
            {people.incoming.length ? (
              <Section title={plural(people.incoming.length, "request")}>
                {people.incoming.map((u) => (
                  <PersonRow key={u.uid} person={u} line={[line(u), "wants to connect"].filter(Boolean).join(", ")}>
                    <Button small title="Accept" loading={busy === u.uid} onPress={() => respond(u, "accept")} />
                    <Button small kind="light" title="Decline" disabled={busy === u.uid} onPress={() => respond(u, "decline")} />
                  </PersonRow>
                ))}
              </Section>
            ) : null}
            <Section title="Your connections">
              {people.connections.length ? people.connections.map((u) => <PersonRow key={u.uid} person={u} line={line(u)} />) : (
                <T style={{ color: C.slate, marginTop: 6 }}>None yet. Open a ride and tap Connect next to someone you know.</T>
              )}
            </Section>
            {people.outgoing.length ? (
              <Section title="Requests you sent">
                {people.outgoing.map((u) => <PersonRow key={u.uid} person={u} line={line(u)}><Status icon="time-outline" label="Waiting" /></PersonRow>)}
              </Section>
            ) : null}
            {maybe.length ? (
              <Section title="Friends of friends">
                {maybe.slice(0, 8).map((u) => (
                  <PersonRow key={u.uid} person={u} line={line(u)}>
                    <Button small kind="light" icon="person-add-outline" title="Connect" aria-label={`Connect with ${u.name}`} loading={busy === u.uid} onPress={() => connect(u)} />
                  </PersonRow>
                ))}
              </Section>
            ) : null}
          </View>
        ) : null}
        {!rides && !error ? <T style={{ color: C.slate, marginTop: 28, fontFamily: F.body }}>Loading your rides…</T> : null}
      </Page>
    </ScrollView>
  );
}
