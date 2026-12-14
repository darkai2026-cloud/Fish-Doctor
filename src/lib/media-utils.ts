/**
 * Client-side media helpers for compressing images and extracting
 * sequential frames from uploaded videos so the vision AI can analyze them.
 */

export async function compressImage(file: File, maxDim = 1024): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to load image"));
      el.src = url;
    });

    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(16, Math.round(img.width * scale));
    const height = Math.max(16, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoFrames(
  file: File,
  frameCount = 4,
  maxWidth = 640
): Promise<{ previewUrl: string; frames: string[] }> {
  const previewUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = previewUrl;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error("Could not read video file"));
  });

  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
  const scale = Math.min(1, maxWidth / Math.max(video.videoWidth || maxWidth, 1));
  const width = Math.max(16, Math.round((video.videoWidth || maxWidth) * scale));
  const height = Math.max(16, Math.round((video.videoHeight || 360) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const frames: string[] = [];
  for (let i = 0; i < frameCount; i++) {
    const ratio = (i + 0.5) / frameCount;
    const targetTime = Math.min(duration * ratio, Math.max(0, duration - 0.05));
    await new Promise<void>(resolve => {
      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        resolve();
      };
      video.addEventListener("seeked", onSeeked);
      video.currentTime = targetTime;
    });
    ctx.drawImage(video, 0, 0, width, height);
    frames.push(canvas.toDataURL("image/jpeg", 0.75));
  }

  return { previewUrl, frames };
}
