export type Scene = {
  id: string;
  text: string;
  duration: number;
  image: string;
};
export type Project = {
  id: string;
  title: string;
  script: string;
  format: "portrait" | "landscape";
  style: "editorial" | "bold" | "minimal";
  scenes: Scene[];
  updatedAt: string;
  audio?: string;
  audioName?: string;
};
export const sample =
  "There is a quieter world waiting outside your screen. A place where the trees do the talking. Where every trail leads somewhere new. Take a breath. Find your own way back.";
export function blank(): Project {
  return {
    id: "",
    title: "",
    script: "",
    format: "portrait",
    style: "editorial",
    scenes: [],
    updatedAt: "",
  };
}
export function splitScript(script: string): Scene[] {
  const parts = script.trim().match(/[^.!?\n]+[.!?]?/g) || [];
  return parts
    .filter((s) => s.trim())
    .flatMap((s) => {
      const words = s.trim().split(/\s+/);
      const result = [];
      for (let i = 0; i < words.length; i += 22)
        result.push(words.slice(i, i + 22).join(" "));
      return result;
    })
    .map((text) => ({
      id: crypto.randomUUID(),
      text,
      duration: Math.max(
        2,
        Math.min(10, Math.ceil(text.split(/\s+/).length / 2.5)),
      ),
      image: "",
    }));
}
export const duration = (p: Project) =>
  p.scenes.reduce((sum, s) => sum + s.duration, 0);
export function time(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("vidlash-studio", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("projects", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new Error(
          "Browser storage is unavailable. Enable site storage to save drafts.",
        ),
      );
  });
}
export async function listProjects(): Promise<Project[]> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const request = db
        .transaction("projects")
        .objectStore("projects")
        .getAll();
      request.onsuccess = () =>
        resolve(
          (request.result as Project[]).sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt),
          ),
        );
      request.onerror = () => reject(new Error("Could not load your drafts."));
    });
  } finally {
    db.close();
  }
}
export async function storeProject(project: Project) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("projects", "readwrite");
      transaction.objectStore("projects").put(project);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(
          new Error(
            "Could not save. Your browser storage may be full. Export a project backup before leaving.",
          ),
        );
    });
  } finally {
    db.close();
  }
}
export async function deleteProject(id: string) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("projects", "readwrite");
      tx.objectStore("projects").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(new Error("Could not delete this draft."));
    });
  } finally {
    db.close();
  }
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function readImage(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("Choose a JPG, PNG or WebP image under 10 MB.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * ratio;
  canvas.height = bitmap.height * ratio;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
