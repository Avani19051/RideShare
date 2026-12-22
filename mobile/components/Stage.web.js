// 3D stage for the browser. three.js is fetched only when a stage is shown.
// If WebGL isn't available, onFail lets the screen draw the 2D scene instead.
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useReducedMotion } from "react-native-reanimated";

export const HAS_3D = true;

export default forwardRef(function Stage({ mode, riders, capacity = 4, labels, labelRange, onFail }, ref) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const still = useReducedMotion();
  const latest = useRef({});
  latest.current = { riders, capacity, labels, labelRange, onFail };

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const { createStage } = await import("../lib/stage3d");
        if (gone) return;
        stage.current = createStage(canvas.current, { mode, still, ...latest.current });
      } catch (e) {
        if (!gone) { console.warn("3D view unavailable:", e?.message); latest.current.onFail?.(); }
      }
    })();
    return () => { gone = true; stage.current?.dispose(); stage.current = null; };
  }, [mode, still]);

  const riderKey = (riders || []).map((r) => `${r.id}${r.you ? "*" : ""}`).join();
  useEffect(() => { stage.current?.setRiders(latest.current.riders || [], capacity); }, [riderKey, capacity]);
  const labelKey = (labels || []).join("|");
  useEffect(() => { stage.current?.setLabels(latest.current.labels || []); }, [labelKey]);

  useImperativeHandle(ref, () => ({ setScroll: (y) => stage.current?.setScroll(y) }), []);

  return <canvas ref={canvas} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
});
