import React, { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { friendlyError, publicApi, saveSession } from "../lib/api";
import { plural } from "../lib/format";
import Scene from "../components/Scene";
import Stage, { HAS_3D } from "../components/Stage";
import { Button, Chip, Field, FieldError, Label, Segments, T, useWide } from "../components/ui";
import { C, F, R } from "../theme";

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

const FRIENDS = [{ id: 1, you: true }, { id: 2 }, { id: 3 }, { id: 4 }];
const PLACES = ["Chandigarh", "Delhi", "Ludhiana"];

function Poster({ height, wide }) {
  const [flat, setFlat] = useState(!HAS_3D);
  const size = wide ? Math.min(150, height * 0.19) : 62;
  const words = (
    <T heading style={{ fontFamily: F.poster, color: "#fff", fontSize: size, lineHeight: size * 1.14, textTransform: "uppercase" }}>
      {wide ? "Go home\ntogether" : "Go home together"}
    </T>
  );
  if (flat) {
    return (
      <Scene sky="dusk" height={height} driving riders={4} jeepWidth={wide ? 260 : 150} jeepX={0.55}>
        <View style={{ padding: wide ? 48 : 20 }}>{words}</View>
      </Scene>
    );
  }
  return (
    <View style={{ height, backgroundColor: "#060913", overflow: "hidden" }}>
      <View style={{ position: "absolute", left: wide ? 48 : 20, right: 12, top: wide ? undefined : 18, bottom: wide ? 104 : undefined }}>{words}</View>
      <Stage mode="road" riders={FRIENDS} labels={PLACES} labelRange={wide ? [0.08, 0.36] : [0.6, 0.86]} onFail={() => setFlat(true)} />
      {wide ? <T style={{ position: "absolute", zIndex: 1, left: 50, bottom: 48, color: "#C9D3EA", fontSize: 18, lineHeight: 26, maxWidth: 420 }}>Share a cab with Thapar students heading your way.</T> : null}
    </View>
  );
}

export default function LoginScreen({ navigation }) {
  const wide = useWide();
  const { height } = useWindowDimensions();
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
      <T style={{ fontFamily: F.displayBold, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: C.ink }}>RideShare</T>
      <Segments value={mode} onChange={switchMode} options={[{ key: "login", label: "Log in" }, { key: "register", label: "Create account" }]} />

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
      <Button title={joining ? "Create account" : "Log in"} loading={loading} onPress={submit} />
      {joining ? <T v="small">Your name, year and connections are visible to other Thapar students on RideShare.</T> : null}
    </View>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: "#fff" }}>
        <View style={{ flex: 1.25 }}><Poster height={height} wide /></View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 48 }} keyboardShouldPersistTaps="handled">{form}</ScrollView>
      </View>
    );
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#fff" }} keyboardShouldPersistTaps="handled">
      <Poster height={joining ? 200 : 330} />
      <View style={{ padding: 20, paddingTop: 24, paddingBottom: 48 }}>{form}</View>
    </ScrollView>
  );
}
