import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, friendlyError, getUser } from "../lib/api";
import { addDays } from "../lib/format";
import CityField, { CityList } from "../components/CityPicker";
import DateField from "../components/DateField";
import { toast } from "../components/Feedback";
import Page from "../components/Page";
import RideCard from "../components/RideCard";
import { Button, Chip, Field, Label, Stepper, T, useWide } from "../components/ui";
import { C, R } from "../theme";

const PHONE_RE = /^\+?[0-9 -]{7,20}$/;
function defaultDeparture() { const d = addDays(new Date(), 1); d.setHours(17, 0, 0, 0); return d; }
const blank = () => ({ city: "", toPatiala: false, stops: [], when: defaultDeparture(), capacity: 4, women: false, driver_name: "", driver_phone: "", car_model: "", car_number: "" });

export default function CreateTripScreen({ navigation, route }) {
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState(null);
  const [f, setF] = useState(blank);
  const [errs, setErrs] = useState({});
  const [addStop, setAddStop] = useState(false);
  const [car, setCar] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v })); setErrs((e) => ({ ...e, [k]: undefined })); };

  useFocusEffect(React.useCallback(() => { getUser().then(setUser); }, []));
  useEffect(() => {
    const p = route.params;
    if (!p?.city && !p?.toPatiala) return;
    setF((x) => ({ ...x, city: p.city || x.city, toPatiala: !!p.toPatiala }));
    navigation.setParams({ city: undefined, toPatiala: undefined });
  }, [route.params, navigation]);

  const start = f.toPatiala ? f.city : "Patiala";
  const dest = f.toPatiala ? "Patiala" : f.city;
  const draft = useMemo(() => ({
    start, dest, route: [start, ...f.stops, dest], departure_date: f.when.toISOString(), capacity: f.capacity, seats_left: f.capacity - 1,
    preference: f.women ? "FEMALE_ONLY" : "ALL", members: user ? [user] : [],
  }), [start, dest, f, user]);

  async function create() {
    const e = {};
    if (!f.city) e.city = "Choose a city.";
    if (f.when.getTime() < Date.now()) e.when = "Choose a time that hasn't passed.";
    if (f.driver_phone.trim() && !PHONE_RE.test(f.driver_phone.trim())) { e.driver_phone = "Enter 7 to 20 digits."; setCar(true); }
    setErrs(e);
    if (Object.keys(e).length) return toast("Check the highlighted fields.", "error");

    setLoading(true);
    const txt = (k) => f[k].trim() || undefined;
    const r = await api("/create-trip", {
      method: "POST",
      body: {
        start, dest, stops: f.stops.length ? f.stops : null, capacity: f.capacity, departure: f.when.toISOString(),
        preference: f.women ? "FEMALE_ONLY" : "ALL",
        driver_name: txt("driver_name"), driver_phone: txt("driver_phone"), car_model: txt("car_model"), car_number: txt("car_number"),
      },
    });
    setLoading(false);
    if (r.expired) return;
    if (!r.ok) return toast(friendlyError(r), "error");
    setF(blank()); setCar(false);
    toast("Ride offered. Others can join now.");
    navigation.navigate("GroupDetails", { group: r.data.group });
  }

  const form = (
    <View style={{ gap: 24, flex: wide ? 1.25 : undefined }}>
      <View>
        <Label>Direction</Label>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip label="From Patiala" on={!f.toPatiala} onPress={() => set("toPatiala")(false)} />
          <Chip label="To Patiala" on={f.toPatiala} onPress={() => set("toPatiala")(true)} />
        </View>
      </View>
      <CityField label={f.toPatiala ? "Starting from" : "Going to"} icon="location-outline" placeholder="Choose a city" value={f.city} onChange={set("city")} error={errs.city} exclude={["Patiala", ...f.stops]} />
      <View>
        <Label hint="Riders can also find you by these">Stops on the way</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {f.stops.map((s) => <Chip key={s} label={s} icon="close" aria-label={`Remove ${s}`} onPress={() => set("stops")(f.stops.filter((x) => x !== s))} />)}
          <Chip label="Add a stop" icon="add" onPress={() => setAddStop(true)} />
        </View>
        <CityList visible={addStop} title="Add a stop" onClose={() => setAddStop(false)} onPick={(c) => set("stops")([...f.stops, c])} exclude={["Patiala", f.city, ...f.stops].filter(Boolean)} />
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <DateField label="Date" mode="date" value={f.when} onChange={set("when")} style={{ flex: 1 }} />
        <DateField label="Time" mode="time" value={f.when} onChange={set("when")} error={errs.when} style={{ flex: 1 }} />
      </View>
      <View>
        <Label hint="Including you">Seats in the car</Label>
        <Stepper label="seats" min={2} max={50} value={f.capacity} onChange={set("capacity")} />
      </View>
      {user?.gender === "F" ? (
        <View>
          <Label>Who can join</Label>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Everyone" on={!f.women} onPress={() => set("women")(false)} />
            <Chip label="Women only" icon="female" on={f.women} onPress={() => set("women")(true)} />
          </View>
          {f.women ? <T v="small" style={{ marginTop: 8 }}>Men won&apos;t see this ride.</T> : null}
        </View>
      ) : null}

      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line }}>
        <Pressable role="button" aria-expanded={car} onPress={() => setCar(!car)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 60 }}>
          <View><T v="strong">Driver and car</T><T v="small">Optional. Helps riders find you.</T></View>
          <Ionicons name={car ? "chevron-up" : "chevron-down"} size={20} color={C.slate} />
        </Pressable>
        {car ? (
          <View style={{ gap: 16, paddingBottom: 20 }}>
            <View style={{ flexDirection: wide ? "row" : "column", gap: 12 }}>
              <Field style={{ flex: wide ? 1 : undefined }} label="Driver's name" value={f.driver_name} onChangeText={set("driver_name")} maxLength={64} />
              <Field style={{ flex: wide ? 1 : undefined }} label="Driver's phone" value={f.driver_phone} onChangeText={set("driver_phone")} keyboardType="phone-pad" maxLength={20} error={errs.driver_phone} />
            </View>
            <View style={{ flexDirection: wide ? "row" : "column", gap: 12 }}>
              <Field style={{ flex: wide ? 1 : undefined }} label="Car" placeholder="Swift Dzire" value={f.car_model} onChangeText={set("car_model")} maxLength={64} />
              <Field style={{ flex: wide ? 1 : undefined }} label="Number plate" placeholder="PB11AB1234" value={f.car_number} onChangeText={(t) => set("car_number")(t.toUpperCase())} autoCapitalize="characters" maxLength={20} />
            </View>
          </View>
        ) : null}
      </View>
      <Button title="Offer this ride" loading={loading} onPress={create} />
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#fff" }} contentContainerStyle={{ paddingTop: insets.top + (wide ? 44 : 24), paddingBottom: 64 }} keyboardShouldPersistTaps="handled">
      <Page max={980}>
        <T v="hero" heading style={{ color: C.ink, marginBottom: 6 }}>Offer a ride</T>
        <T style={{ color: C.slate, marginBottom: 28 }}>Every ride starts or ends in Patiala.</T>
        <View style={{ flexDirection: wide ? "row" : "column", gap: wide ? 56 : 28, alignItems: wide ? "flex-start" : "stretch" }}>
          {form}
          <View style={{ flex: wide ? 1 : undefined, order: wide ? 1 : -1 }}>
            {wide ? <T v="strong" style={{ marginBottom: 10 }}>What riders will see</T> : null}
            <View style={{ borderRadius: R.panel }}><RideCard ride={draft} uid={user?.uid} preview sceneHeight={wide ? 190 : 120} /></View>
          </View>
        </View>
      </Page>
    </ScrollView>
  );
}
