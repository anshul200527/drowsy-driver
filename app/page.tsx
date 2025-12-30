"use client";

import React, { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";

export default function Home() {
  const webcamRef = useRef<Webcam>(null);
  const [alarm, setAlarm] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const eyeClosedStart = useRef<number | null>(null);

  useEffect(() => {
    let faceMesh: any;

    async function load() {
      const mpFaceMesh = await import("@mediapipe/face_mesh/face_mesh");

      faceMesh = new mpFaceMesh.FaceMesh({
        locateFile: (file: string) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      });

      faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      faceMesh.onResults(onResults);
      detect();
    }

    async function detect() {
      if (
        webcamRef.current &&
        webcamRef.current.video &&
        webcamRef.current.video.readyState === 4
      ) {
        await faceMesh.send({ image: webcamRef.current.video });
      }
      requestAnimationFrame(detect);
    }

    load();
  }, []);

  function EAR(p1: any, p2: any, p3: any, p4: any, p5: any, p6: any) {
    const dist = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y);
    return (dist(p2, p6) + dist(p3, p5)) / (2.0 * dist(p1, p4));
  }

  function onResults(results: any) {
    if (
      !results.multiFaceLandmarks ||
      !results.multiFaceLandmarks.length ||
      !Array.isArray(results.multiFaceLandmarks[0])
    ) {
      return;
    }

    const lm = results.multiFaceLandmarks[0];
    if (!lm || lm.length < 380) return;

    // ---- Face size check (skip if too far) ----
    const xs = lm.map((p: any) => p.x);
    const ys = lm.map((p: any) => p.y);

    const faceWidth = Math.max(...xs) - Math.min(...xs);
    const faceHeight = Math.max(...ys) - Math.min(...ys);

    if (faceWidth < 0.15 || faceHeight < 0.15) {
      // console.log("Move closer");
      return;
    }

    // ---- EAR calculation ----
    const leftEAR = EAR(lm[33], lm[160], lm[158], lm[133], lm[153], lm[144]);
    const rightEAR = EAR(
      lm[362],
      lm[385],
      lm[387],
      lm[263],
      lm[373],
      lm[380]
    );

    const avgEAR = (leftEAR + rightEAR) / 2;

    // More sensitive settings
    const EAR_THRESHOLD = 0.32; // eye closed if below this
    const SLEEP_TIME = 700;     // ms

    // Debug (optional): console.log("EAR =", avgEAR);

    if (avgEAR < EAR_THRESHOLD) {
      if (!eyeClosedStart.current) eyeClosedStart.current = Date.now();

      if (Date.now() - eyeClosedStart.current >= SLEEP_TIME) {
        if (!alarm) setAlarm(true);
        audioRef.current?.play().catch(() => {});
      }
    } else {
      eyeClosedStart.current = null;
      if (alarm) setAlarm(false);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    }
  }

  return (
    <div style={{ textAlign: "center", paddingTop: 20 }}>
      <h1>Drowsy Driver Detection</h1>

      <Webcam
        ref={webcamRef}
        style={{ width: 420, height: 320, borderRadius: 8 }}
        videoConstraints={{
          width: 640,
          height: 480,
          facingMode: "user",
        }}
      />

      <audio src="/alarm.mp3" ref={audioRef} loop />

      {alarm ? (
        <h2 style={{ color: "red" }}>WAKE UP! Eyes detected closed!</h2>
      ) : (
        <h3>Monitoring… keep your face in view.</h3>
      )}
    </div>
  );
}
