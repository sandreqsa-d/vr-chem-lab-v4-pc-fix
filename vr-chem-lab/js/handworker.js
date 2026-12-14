// Fast off-thread MediaPipe HandLandmarker (256px input for low-latency tracking).
let model = null;

self.onmessage = async ({ data }) => {
  if (data.type === "init") {
    try {
      const { FilesetResolver, HandLandmarker } = await import(
        data.cdn + "/vision_bundle.mjs"
      );
      const files = await FilesetResolver.forVisionTasks(data.cdn + "/wasm");
      const make = async (delegate) => {
        const m = await HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: data.model, delegate },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.35,
          minHandPresenceConfidence: 0.35,
          minTrackingConfidence: 0.35,
        });
        const blank = await createImageBitmap(new ImageData(64, 64));
        m.detectForVideo(blank, 1);
        blank.close();
        return m;
      };
      model = await make("CPU");
      postMessage({ type: "ready" });
    } catch (e) {
      postMessage({ type: "failed", message: String(e) });
    }
    return;
  }
  try {
    const start = performance.now();
    const res = model.detectForVideo(data.bitmap, data.t);
    postMessage({
      type: "result",
      t: data.t, generation: data.generation, inferenceMs: performance.now()-start,
      landmarks: res.landmarks || [],
      handedness: (res.handednesses || []).map(
        (h) => h?.[0]?.categoryName || "Right",
      ),
    });
  } catch (e) {
    postMessage({ type: "error", message: String(e) });
  }
  data.bitmap.close();
};
