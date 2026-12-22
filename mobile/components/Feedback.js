// toast("Joined") and await confirm({...}) work on web, Android and iOS.
// (React Native's Alert.alert does nothing in a browser.)
import React, { useEffect, useRef, useState } from "react";
import { Modal, Platform, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F, R } from "../theme";
import { Button, T } from "./ui";

let showToast = () => {};
let showConfirm = async () => false;
export const toast = (message, kind = "ok") => showToast({ message, kind, id: Date.now() });
export const confirm = (opts) => showConfirm(opts);

export function FeedbackHost() {
  const [t, setT] = useState(null);
  const [q, setQ] = useState(null);
  const timer = useRef();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    showToast = (x) => {
      setT(x);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setT(null), x.kind === "error" ? 6000 : 3500);
    };
    showConfirm = (opts) => new Promise((resolve) => setQ({ ...opts, resolve }));
    return () => clearTimeout(timer.current);
  }, []);

  const answer = (v) => { q?.resolve(v); setQ(null); };

  return (
    <>
      <View aria-live="polite"
        style={{ pointerEvents: "none", position: Platform.OS === "web" ? "fixed" : "absolute", top: insets.top + 16, left: 16, right: 16, alignItems: "center", zIndex: 1000 }}>
        {t ? (
          <Animated.View key={t.id} entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(160)}
            style={{ maxWidth: 480, flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: C.ink, borderRadius: R.field, paddingVertical: 13, paddingHorizontal: 16, borderWidth: 1, borderColor: "#4A4F5A" }}>
            <Ionicons name={t.kind === "error" ? "alert-circle" : "checkmark-circle"} size={20} color={t.kind === "error" ? "#FF9AA1" : "#6FDB98"} />
            <T style={{ color: "#fff", fontFamily: F.medium, flexShrink: 1 }}>{t.message}</T>
          </Animated.View>
        ) : null}
      </View>

      <Modal visible={!!q} transparent animationType="fade" onRequestClose={() => answer(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(20,22,28,0.55)", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <View style={{ width: "100%", maxWidth: 400, backgroundColor: "#fff", borderRadius: R.panel, padding: 24 }}>
            <T v="h2" heading>{q?.title}</T>
            <T style={{ color: C.slate, marginTop: 6, marginBottom: 20 }}>{q?.body}</T>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button outerStyle={{ flex: 1 }} kind="light" title={q?.cancel || "Cancel"} onPress={() => answer(false)} />
              <Button outerStyle={{ flex: 1 }} kind={q?.danger ? "danger" : "primary"} title={q?.action || "OK"} onPress={() => answer(true)} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
