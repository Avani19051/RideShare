// The launch film, at the foot of the login page. Nothing downloads until play.
import React from "react";
import { View } from "react-native";
import { BRAND, F } from "../theme";
import Page from "./Page";
import { T, useWide } from "./ui";

export default function Film() {
  const wide = useWide();
  return (
    <View style={{ backgroundColor: "#131313", paddingTop: wide ? 72 : 40, paddingBottom: wide ? 88 : 48 }}>
      <Page max={1000}>
        <T heading style={{ fontFamily: F.displayBold, color: BRAND.cream, fontSize: wide ? 44 : 28, lineHeight: wide ? 52 : 34, letterSpacing: -1, marginBottom: wide ? 28 : 18 }}>Why we built RideShare</T>
        <video controls playsInline preload="none" poster="/rideshare-film.jpg" src="/rideshare-film.mp4" aria-label="RideShare launch film, 45 seconds"
          style={{ display: "block", width: "100%", aspectRatio: "16 / 9", borderRadius: 12, backgroundColor: "#000" }} />
      </Page>
    </View>
  );
}
