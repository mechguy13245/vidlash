import { duration, type Project } from "./project";
export async function loadImages(project: Project) {
  if (project.style === "bold")
    await document.fonts.load('400 48px "Archivo Black"');
  return Promise.all(
    project.scenes.map((scene) =>
      scene.image
        ? new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () =>
              reject(
                new Error(
                  "A scene image could not be loaded. Replace it and try again.",
                ),
              );
            image.src = scene.image;
          })
        : Promise.resolve(null),
    ),
  );
}
export function paint(
  canvas: HTMLCanvasElement,
  project: Project,
  images: (HTMLImageElement | null)[],
  elapsed: number,
) {
  const ctx = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  let start = 0,
    index = 0;
  while (
    index < project.scenes.length - 1 &&
    start + project.scenes[index].duration <= elapsed
  ) {
    start += project.scenes[index].duration;
    index++;
  }
  const scene = project.scenes[index];
  if (!scene) return;
  const image = images[index];
  const local = Math.min(1, Math.max(0, (elapsed - start) / scene.duration));
  ctx.fillStyle = ["#45312a", "#65483e", "#83564b"][index % 3];
  ctx.fillRect(0, 0, w, h);
  if (image) {
    const scale =
      Math.max(w / image.width, h / image.height) * (1 + local * 0.045);
    ctx.drawImage(
      image,
      (w - image.width * scale) / 2,
      (h - image.height * scale) / 2,
      image.width * scale,
      image.height * scale,
    );
  }
  const gradient = ctx.createLinearGradient(0, h * 0.25, 0, h);
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, "rgba(0,0,0,.82)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  const size = Math.round(w * (project.format === "portrait" ? 0.075 : 0.048));
  ctx.font = `${project.style === "bold" ? 400 : 500} ${size}px ${project.style === "editorial" ? "Georgia" : project.style === "bold" ? '"Archivo Black", Arial' : "Arial"}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const maxWidth = w * 0.82,
    words = scene.text.split(/\s+/),
    lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  const lh = size * 1.22;
  const top = Math.max(h * 0.15, h * 0.78 - (lines.length * lh) / 2);
  lines.forEach((text, i) => {
    if (project.style === "bold") {
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = "#c8203a";
      ctx.fillRect((w - tw) / 2 - 12, top + i * lh - 3, tw + 24, lh);
    }
    ctx.fillStyle = project.style === "bold" ? "#fff5e9" : "#fff";
    ctx.fillText(text, w / 2, top + i * lh);
  });
}
export async function renderVideo(
  project: Project,
  onProgress: (value: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  if (
    typeof MediaRecorder === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream
  )
    throw new Error(
      "This browser cannot export video. Try the latest Chrome or Edge.",
    );
  const mimeType = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ].find((t) => MediaRecorder.isTypeSupported(t));
  if (!mimeType)
    throw new Error("No supported video encoder. Try Chrome or Edge.");
  const images = await loadImages(project);
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
  const canvas = document.createElement("canvas");
  canvas.width = project.format === "portrait" ? 720 : 1280;
  canvas.height = project.format === "portrait" ? 1280 : 720;
  paint(canvas, project, images, 0);
  const stream = canvas.captureStream(30);
  let audioContext: AudioContext | undefined;
  let audioSource: AudioBufferSourceNode | undefined;
  let animation = 0;
  try {
    if (project.audio) {
      audioContext = new AudioContext();
      await audioContext.resume();
      const bytes = await (await fetch(project.audio)).arrayBuffer();
      const buffer = await audioContext.decodeAudioData(bytes);
      const destination = audioContext.createMediaStreamDestination();
      audioSource = audioContext.createBufferSource();
      audioSource.buffer = buffer;
      audioSource.connect(destination);
      destination.stream
        .getAudioTracks()
        .forEach((track) => stream.addTrack(track));
    }
    if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
    return await new Promise<Blob>((resolve, reject) => {
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 5000000,
      });
      let finished = false;
      const abort = () => {
        if (recorder.state !== "inactive") recorder.stop();
        reject(new DOMException("Cancelled", "AbortError"));
      };
      signal.addEventListener("abort", abort, { once: true });
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        signal.removeEventListener("abort", abort);
        reject(
          new Error(
            "Video encoding failed. Try a shorter video or another browser.",
          ),
        );
      };
      recorder.onstop = () => {
        signal.removeEventListener("abort", abort);
        if (finished) {
          onProgress(100);
          resolve(new Blob(chunks, { type: recorder.mimeType }));
        }
      };
      recorder.start(500);
      audioSource?.start();
      const started = performance.now();
      const seconds = duration(project);
      const frame = () => {
        if (signal.aborted || recorder.state !== "recording") return;
        const elapsed = (performance.now() - started) / 1000;
        paint(canvas, project, images, Math.min(seconds - 0.01, elapsed));
        onProgress(Math.min(99, Math.floor((elapsed / seconds) * 100)));
        if (elapsed >= seconds) {
          finished = true;
          recorder.stop();
        } else animation = requestAnimationFrame(frame);
      };
      animation = requestAnimationFrame(frame);
    });
  } finally {
    cancelAnimationFrame(animation);
    stream.getTracks().forEach((t) => t.stop());
    if (audioSource) {
      try {
        audioSource.stop();
      } catch {
        /* The source may not have started if decoding was cancelled. */
      }
    }
    await audioContext?.close();
  }
}
