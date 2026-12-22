import React from "react";
import { View, useWindowDimensions } from "react-native";
import { MAX } from "../theme";

/** Width available to page content, after side padding. */
export function useContentWidth(max = MAX) {
  const { width } = useWindowDimensions();
  return Math.min(max, width - (width >= 900 ? 64 : 36));
}
export default function Page({ children, max = MAX, style }) {
  return <View style={[{ width: useContentWidth(max), alignSelf: "center" }, style]}>{children}</View>;
}
