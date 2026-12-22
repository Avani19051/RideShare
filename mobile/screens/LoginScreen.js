import React, { useRef, useState } from "react";
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { friendlyError, publicApi, saveSession } from "../lib/api";
import { plural } from "../lib/format";
import Film from "../components/Film";
import Intro, { introPending } from "../components/Intro";
import RoadMap from "../components/RoadMap";
import { Button, Chip, Field, FieldError, Label, Segments, T, useWide } from "../components/ui";
import { BRAND, C, F, R } from "../theme";

// Same rules as the backend, so most mistakes are caught before sending
const EMAIL_RE = /^[a-z0-9._%+-]+@thapar\.edu$/;
const NAME_RE = /^[A-Za-z][A-Za-z .'-]{1,59}$/;
const ROLL_RE = /^[0-9]{6,12}$/;
function passwordProblem(pw) {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (pw.length > 72) return "Use at most 72 characters.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Include at least one letter and one number.";
  return null;
}

function Poster({ width, height, wide }) {
  return (
    <View style={{ height, backgroundColor: BRAND.red, overflow: "hidden" }}>
      <RoadMap width={width} height={height} cx={wide ? 0.52 : 0.56} cy={wide ? 0.66 : 0.78} scale={wide ? Math.min(0.72, width / 960) : 0.42} drive />
      <View style={{ padding: wide ? 48 : 20, paddingTop: wide ? 52 : 24, gap: wide ? 12 : 4, pointerEvents: "none" }}>
        <T heading style={{ fontFamily: F.displayBold, color: "#fff", fontSize: wide ? Math.min(54, width / 13) : 32, lineHeight: wide ? 60 : 37, letterSpacing: wide ? -1.6 : -0.7 }}>Ride together, safely.</T>
        <T style={{ color: BRAND.peach, fontSize: wide ? 19 : 15, lineHeight: wide ? 27 : 21, maxWidth: 480 }}>Share a cab with Thapar students heading your way.</T>
      </View>
    </View>
  );
}

const POSTER = 0.55; // share of the width on desktop

export default function LoginScreen({ navigation }) {
  const wide = useWide();
  const { width, height } = useWindowDimensions();
  const scroll = useRef(null);
  const filmY = useRef(0);
  const [intro, setIntro] = useState(introPending);
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ email: "", password: "", name: "", rollNo: "", gender: "", year: "" });
  const [errs, setErrs] = useState({});
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const joining = mode === "register";

  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v })); setErrs((x) => ({ ...x, [k]: undefined })); };
  function switchMode(m) { setMode(m); setError(""); setErrs({}); setF((x) => ({ ...x, password: "" })); }

  async function submit() {
    if (loading) return;
    const email = f.email.trim().toLowerCase();
    const name = f.name.replace(/\s+/g, " ").trim();
    const e = {};
    if (!EMAIL_RE.test(email)) e.email = "Enter your @thapar.edu email.";
    if (joining) {
      if (!NAME_RE.test(name)) e.name = "Enter your full name, letters only.";
      if (!ROLL_RE.test(f.rollNo)) e.rollNo = "Roll numbers have 6 to 12 digits.";
      const pw = passwordProblem(f.password);
      if (pw) e.password = pw;
      if (!f.gender) e.gender = "Choose one.";
      if (!f.year) e.year = "Choose your year.";
    } else if (!f.password) e.password = "Enter your password.";
    setErrs(e); setError("");
    if (Object.keys(e).length) return;

    setLoading(true);
    const r = joining
      ? await publicApi("/register", { method: "POST", body: { email, password: f.password, name, gender: f.gender, year: Number(f.year), rollNo: f.rollNo } })
      : await publicApi("/login", { method: "POST", body: { email, password: f.password } });
    setLoading(false);
    if (!r.ok) return setError(friendlyError(r));
    await saveSession(r.data);
    navigation.replace("Main");
  }

  const form = (
    <View style={{ width: "100%", maxWidth: 420, alignSelf: "center", gap: 18 }}>
      <T style={{ fontFamily: F.displayBold, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: BRAND.red }}>RideShare</T>
      <Segments accent={BRAND.red} value={mode} onChange={switchMode} options={[{ key: "login", label: "Log in" }, { key: "register", label: "Create account" }]} />

      {error ? (
        <View role="alert" style={{ flexDirection: "row", gap: 10, backgroundColor: C.redSoft, borderRadius: R.field, padding: 14 }}>
          <Ionicons name="alert-circle" size={20} color="#B3232E" />
          <T style={{ flex: 1, fontFamily: F.medium, color: "#8E1B25" }}>{error}</T>
        </View>
      ) : null}

      {joining ? (
        <>
          <Field label="Full name" value={f.name} onChangeText={set("name")} error={errs.name} autoComplete="name" />
          <Field label="Roll number" value={f.rollNo} onChangeText={(t) => set("rollNo")(t.replace(/\D/g, ""))} error={errs.rollNo} keyboardType="number-pad" maxLength={12} />
        </>
      ) : null}
      <Field label="Thapar email" value={f.email} onChangeText={set("email")} error={errs.email} placeholder="name_be23@thapar.edu"
        autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" onSubmitEditing={submit} />
      <Field label="Password" hint={joining ? "8 or more, with a letter and a number" : undefined} value={f.password} onChangeText={set("password")} error={errs.password}
        secureTextEntry={!showPw} autoCapitalize="none" autoCorrect={false} autoComplete={joining ? "new-password" : "current-password"} onSubmitEditing={submit}
        right={(
          <Pressable role="button" aria-label={showPw ? "Hide password" : "Show password"} onPress={() => setShowPw(!showPw)} hitSlop={10}>
            <Ionicons name={showPw ? "eye-off-outline" : "eye-outline"} size={21} color={C.slate} />
          </Pressable>
        )} />
      {joining ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18 }}>
          <View>
            <Label>Gender</Label>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Chip label="Female" on={f.gender === "F"} onPress={() => set("gender")("F")} />
              <Chip label="Male" on={f.gender === "M"} onPress={() => set("gender")("M")} />
            </View>
            <FieldError>{errs.gender}</FieldError>
          </View>
          <View>
            <Label>Year</Label>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {["1", "2", "3", "4", "5"].map((y) => <Chip key={y} label={y} on={f.year === y} onPress={() => set("year")(y)} aria-label={`Year ${y} of ${plural(5, "year")}`} />)}
            </View>
            <FieldError>{errs.year}</FieldError>
          </View>
        </View>
      ) : null}
      <Button kind="brand" title={joining ? "Create account" : "Log in"} loading={loading} onPress={submit} />
      {!joining && Platform.OS === "web" ? (
        <Pressable role="link" onPress={() => scroll.current?.scrollTo({ y: filmY.current, animated: true })} style={{ alignSelf: "center", flexDirection: "row", gap: 8, alignItems: "center", minHeight: 44 }}>
          <Ionicons name="play-circle" size={20} color={BRAND.red} />
          <T style={{ fontFamily: F.bold, color: BRAND.red }}>Watch the RideShare film</T>
        </Pressable>
      ) : null}
      {joining ? <T v="small">Your name, year and connections are visible to other Thapar students on RideShare.</T> : null}
    </View>
  );

  const page = wide ? (
    <View style={{ flexDirection: "row", backgroundColor: "#fff" }}>
      <View style={{ width: Math.round(width * POSTER), backgroundColor: BRAND.red }}><Poster width={width * POSTER} height={height} wide /></View>
      <View style={{ flex: 1, minHeight: height, justifyContent: "center", padding: 48 }}>{form}</View>
    </View>
  ) : (
    <View>
      <Poster width={width} height={joining ? 210 : 320} />
      <View style={{ padding: 20, paddingTop: 24, paddingBottom: 48 }}>{form}</View>
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} style={{ flex: 1, backgroundColor: "#fff" }} keyboardShouldPersistTaps="handled">
        {page}
        <View onLayout={(e) => { filmY.current = e.nativeEvent.layout.y; }}><Film /></View>
      </ScrollView>
      {intro ? <Intro landX={wide ? POSTER + (1 - POSTER) / 2 : 0.5} onDone={() => setIntro(false)} /> : null}
    </View>
  );
}
