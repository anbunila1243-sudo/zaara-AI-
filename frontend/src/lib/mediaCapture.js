export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function captureScreenshotPng() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error("Not supported in this browser");
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
  try {
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    await video.play();

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(video, 0, 0, width, height);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) {
      throw new Error("Failed to encode screenshot PNG.");
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    triggerBlobDownload(blob, `jarvis-screenshot-${stamp}.png`);
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export async function startScreenRecorder(onSaved, onError) {
  if (
    !navigator.mediaDevices?.getDisplayMedia ||
    typeof MediaRecorder === "undefined"
  ) {
    throw new Error("Not supported in this browser");
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: false,
  });
  const chunks = [];
  const recorder = new MediaRecorder(stream);

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  recorder.onerror = () => {
    stream.getTracks().forEach((track) => track.stop());
    onError?.("Screen recording failed.");
  };

  recorder.onstop = () => {
    stream.getTracks().forEach((track) => track.stop());
    if (chunks.length > 0) {
      const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      triggerBlobDownload(blob, `jarvis-recording-${stamp}.webm`);
      onSaved?.();
    }
  };

  const [track] = stream.getVideoTracks();
  if (track) {
    track.onended = () => {
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
    };
  }

  recorder.start();
  return () => {
    if (recorder.state !== "inactive") {
      recorder.stop();
    } else {
      stream.getTracks().forEach((t) => t.stop());
    }
  };
}
