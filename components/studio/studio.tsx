"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./icon";
import {
  blank,
  deleteProject,
  download,
  duration,
  listProjects,
  readImage,
  sample,
  splitScript,
  storeProject,
  time,
  type Project,
  type Scene,
} from "@/lib/studio/project";
import { loadImages, paint, renderVideo } from "@/lib/studio/render";
type View = "create" | "library" | "settings";
const styles = [
  { id: "editorial", title: "Editorial", note: "A little cinematic." },
  { id: "bold", title: "Bold", note: "Made to stand out." },
  { id: "minimal", title: "Minimal", note: "Let the story lead." },
] as const;
export default function Studio() {
  const [view, setView] = useState<View>("create");
  const [tab, setTab] = useState<"script" | "scenes">("script");
  const [project, setProject] = useState<Project>(blank);
  const [projects, setProjects] = useState<Project[]>([]);
  const [mobile, setMobile] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [help, setHelp] = useState(false);
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exported, setExported] = useState<Blob | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const abort = useRef<AbortController | null>(null);
  const modalOpen =
    help || exporting || !!exported || !!confirmDelete || confirmNew;
  const total = duration(project);
  const scene = project.scenes[selected];
  useEffect(() => {
    listProjects()
      .then(setProjects)
      .catch((e) => setMessage(e.message));
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 7000);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty || exporting) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, exporting]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!modalOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    const focusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]',
        ) || [],
      );
    focusable()[0]?.focus();
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        const items = focusable(),
          first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handle);
    return () => {
      document.removeEventListener("keydown", handle);
      previous?.focus();
    };
  }, [modalOpen, exporting]);

  const change = (patch: Partial<Project>) => {
    setProject((p) => ({ ...p, ...patch }));
    setDirty(true);
    setExported(null);
    setPlaying(false);
  };
  const updateScene = (id: string, patch: Partial<Scene>) =>
    change({
      scenes: project.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  const save = async (value = project) => {
    setSaving(true);
    try {
      const saved = {
        ...value,
        id: value.id || crypto.randomUUID(),
        title: value.title.trim() || "Untitled video",
        updatedAt: new Date().toISOString(),
      };
      await storeProject(saved);
      setProject(saved);
      setProjects(await listProjects());
      setDirty(false);
      return saved;
    } catch (e) {
      setMessage((e as Error).message);
      return null;
    } finally {
      setSaving(false);
    }
  };
  const fresh = () => {
    if (dirty) {
      setConfirmNew(true);
      return;
    }
    reset();
  };
  const reset = () => {
    setProject(blank());
    setDirty(false);
    setView("create");
    setTab("script");
    setSelected(0);
    setPosition(0);
    setPlaying(false);
    setExported(null);
    setMobile(false);
    setConfirmNew(false);
  };
  const useSample = () => {
    change({ title: "A quieter world", script: sample });
    setMessage("Sample script loaded. You can edit every word.");
  };
  const build = async () => {
    const scenes = splitScript(project.script);
    if (!scenes.length) {
      setMessage("Write a script first.");
      return;
    }
    if (
      scenes.length > 24 ||
      scenes.reduce((sum, s) => sum + s.duration, 0) > 180
    ) {
      setMessage(
        "Keep your first video under 3 minutes or 24 scenes. Shorten your script and try again.",
      );
      return;
    }
    const next = { ...project, scenes };
    change(next);
    setTab("scenes");
    setSelected(0);
    setPosition(0);
    await save(next);
  };
  const open = (p: Project) => {
    if (dirty && p.id !== project.id) {
      setMessage(
        "Save your current changes or start a new video before opening another draft.",
      );
      return;
    }
    setProject(p);
    setView("create");
    setTab("scenes");
    setSelected(0);
    setPosition(0);
    setPlaying(false);
    setDirty(false);
    setExported(null);
  };
  const chooseScene = (index: number) => {
    setSelected(index);
    setPosition(
      project.scenes.slice(0, index).reduce((sum, s) => sum + s.duration, 0),
    );
    setPlaying(false);
  };
  const previewProject = project.scenes.length
    ? project
    : {
        ...project,
        scenes: [
          {
            id: "preview",
            text: "There’s a story in everything.",
            duration: 5,
            image: "/studio/forest.jpg",
          },
        ],
      };
  const previewImages = useRef<(HTMLImageElement | null)[]>([]);
  // The canvas used for preview shares the same drawing routine as the exported video.
  useEffect(() => {
    let active = true;
    loadImages(previewProject)
      .then((images) => {
        if (active && canvas.current) {
          previewImages.current = images;
          paint(canvas.current, previewProject, images, position);
        }
      })
      .catch((e) => setMessage(e.message));
    return () => {
      active = false;
    };
  }, [project, view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (canvas.current && previewImages.current.length)
      paint(canvas.current, previewProject, previewImages.current, position);
  }, [position, project, view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing) {
      audio.current?.pause();
      return;
    }
    const audioElement = audio.current;
    const started = performance.now() - position * 1000;
    let frame = 0;
    if (audioElement) {
      audioElement.currentTime = position;
      audioElement
        .play()
        .catch(() =>
          setMessage("The audio could not be played. Try another file."),
        );
    }
    const tick = () => {
      const next = (performance.now() - started) / 1000;
      if (next >= total) {
        setPlaying(false);
        setPosition(0);
      } else {
        setPosition(next);
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      audioElement?.pause();
    };
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  const exportVideo = async () => {
    if (exporting || !project.scenes.length) return;
    if (total > 180) {
      setMessage("Keep your export under 3 minutes.");
      return;
    }
    if (
      project.scenes.some(
        (s) => !s.text.trim() || !Number.isFinite(s.duration) || s.duration < 1,
      )
    ) {
      setMessage(
        "Every scene needs a caption and a duration of at least one second.",
      );
      return;
    }
    setPlaying(false);
    if (!(await save())) return;
    setExporting(true);
    setExported(null);
    setProgress(0);
    abort.current = new AbortController();
    try {
      setExported(
        await renderVideo(project, setProgress, abort.current.signal),
      );
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage((e as Error).message);
    } finally {
      setExporting(false);
    }
  };
  const name =
    project.title
      .trim()
      .replace(/[^a-zA-Z0-9 -]/g, "")
      .slice(0, 80) || "vidlash-video";
  const attachAudio = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("audio/") || file.size > 20 * 1024 * 1024) {
      setMessage("Choose an audio file under 20 MB.");
      return;
    }
    try {
      const bytes = await file.arrayBuffer();
      const context = new AudioContext();
      try {
        await context.decodeAudioData(bytes);
      } finally {
        await context.close();
      }
      const reader = new FileReader();
      reader.onerror = () => setMessage("Could not read this audio file.");
      reader.onload = () =>
        change({ audio: reader.result as string, audioName: file.name });
      reader.readAsDataURL(file);
    } catch {
      setMessage("This audio format cannot be decoded. Try MP3 or WAV.");
    }
  };
  const upload = async (file?: File) => {
    if (!file || !scene) return;
    try {
      updateScene(scene.id, { image: await readImage(file) });
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  const activeNav = (next: View) => {
    if (exporting) return;
    setView(next);
    setMobile(false);
    setPlaying(false);
  };
  const moveScene = (offset: number) => {
    const next = [...project.scenes];
    const target = selected + offset;
    [next[selected], next[target]] = [next[target], next[selected]];
    change({ scenes: next });
    setSelected(target);
    setPosition(next.slice(0, target).reduce((sum, s) => sum + s.duration, 0));
  };
  const downloadVideo = () => {
    if (exported)
      download(
        exported,
        `${name}.${exported.type.includes("mp4") ? "mp4" : "webm"}`,
      );
  };
  const refresh = useCallback(
    async () => setProjects(await listProjects()),
    [],
  );
  return (
    <div className="studio-shell">
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside inert={modalOpen} className={`sidebar ${mobile ? "is-open" : ""}`}>
        <button
          className="wordmark"
          disabled={exporting}
          onClick={() => activeNav("create")}
          aria-label="Vidlash home"
        >
          <span className="logo-mark">
            <i />
            <i />
            <i />
          </span>
          vidlash<span className="wordmark-period">.</span>
        </button>
        <div className="workspace">
          <span className="workspace-avatar">V</span>
          <div>
            Personal workspace<small>Video studio</small>
          </div>
          <Icon name="down" size={15} />
        </div>
        <button className="new-video" onClick={fresh} disabled={exporting}>
          <Icon name="plus" size={19} /> New video
        </button>
        <div className="nav-caption">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <button
            className={view === "create" ? "nav-item active" : "nav-item"}
            onClick={() => activeNav("create")}
          >
            <Icon name="grid" />
            Create a video
          </button>
          <button
            className={view === "library" ? "nav-item active" : "nav-item"}
            onClick={() => activeNav("library")}
          >
            <Icon name="folder" />
            My videos<span className="nav-count">{projects.length}</span>
          </button>
        </nav>
        <div className="nav-caption second-caption">CREATE WITH</div>
        <button
          className="nav-item"
          disabled={exporting}
          onClick={() => {
            activeNav("create");
            change({ format: "landscape" });
          }}
        >
          <Icon name="film" />
          Long-form video
        </button>
        <button
          className="nav-item"
          disabled={exporting}
          onClick={() => {
            activeNav("create");
            change({ format: "portrait" });
          }}
        >
          <Icon name="phone" />
          Short-form video
        </button>
        <div className="sidebar-bottom">
          <div className="local-card">
            <span className="local-icon">
              <Icon name="save" size={18} />
            </span>
            <strong>Your ideas, saved here.</strong>
            <p>
              Drafts stay in this browser.
              <br />
              Back up projects to keep a copy.
            </p>
            <button onClick={() => setHelp(true)}>
              How it works <Icon name="chevron" size={14} />
            </button>
          </div>
          <button
            className={`nav-item ${view === "settings" ? "active" : ""}`}
            onClick={() => activeNav("settings")}
          >
            <Icon name="settings" />
            Settings
          </button>
          <button className="nav-item" onClick={() => setHelp(true)}>
            <Icon name="help" />
            Help & guide
          </button>
          <Link className="profile" href="/account">
            <span className="profile-avatar">
              <Icon name="user" size={18} />
            </span>
            <div>
              Your account<small>Sign in to manage your profile</small>
            </div>
            <Icon name="chevron" size={14} />
          </Link>
        </div>
      </aside>
      <div className="main-wrap" inert={modalOpen}>
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Icon name="menu" />
            </button>
            <span>Workspace</span>
            <span className="crumb-slash">/</span>
            <strong>
              {view === "library"
                ? "My videos"
                : view === "settings"
                  ? "Settings"
                  : "Create a video"}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="storage-label">
              <Icon name="save" size={14} /> Browser workspace
            </span>
            <button
              className="icon-button"
              aria-label="Open help"
              onClick={() => setHelp(true)}
            >
              <Icon name="help" size={18} />
            </button>
          </div>
        </header>
        <main className="studio-main">
          {view === "create" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">THE STUDIO</div>
                  <h1>
                    {project.id
                      ? project.title
                      : "Your next story starts here."}
                  </h1>
                  <p>
                    {project.id
                      ? "Make it yours. One scene at a time."
                      : "Turn a script into a video worth watching."}
                  </p>
                </div>
                <span className="heading-note">
                  <span /> A little idea. A lot of possibility.
                </span>
              </div>
              {!project.id && (
                <div className="welcome-banner">
                  <img
                    src="/studio/forest.jpg"
                    alt="Sunlight falling through a green forest"
                  />
                  <div className="banner-shade" />
                  <div className="banner-content">
                    <span className="banner-label">
                      FROM WORDS TO SOMETHING MORE
                    </span>
                    <h2>
                      Big stories.
                      <br />
                      Small beginnings.
                    </h2>
                    <p>
                      A script, a few scenes, your point of view.
                      <br />
                      You’ve got everything you need to start.
                    </p>
                    <button
                      className="light-button"
                      disabled={exporting}
                      onClick={useSample}
                    >
                      <Icon name="play" size={15} /> Explore a sample
                    </button>
                  </div>
                  <div className="banner-corner">
                    <span className="corner-line" /> MADE FOR YOUR IMAGINATION
                  </div>
                </div>
              )}
              <section className="editor-layout" aria-label="Video editor">
                <div className="editor-panel">
                  <div className="editor-tabs">
                    <button
                      className={tab === "script" ? "selected" : ""}
                      onClick={() => setTab("script")}
                    >
                      <Icon name="script" size={17} />
                      Your script
                    </button>
                    <button
                      className={tab === "scenes" ? "selected" : ""}
                      disabled={!project.scenes.length}
                      onClick={() => setTab("scenes")}
                    >
                      <Icon name="film" size={17} />
                      Storyboard
                      {project.scenes.length > 0 && (
                        <span>{project.scenes.length}</span>
                      )}
                    </button>
                    <span className="save-label">
                      {dirty
                        ? "Unsaved changes"
                        : project.id
                          ? "Saved in browser"
                          : "Start with a script"}
                    </span>
                  </div>
                  <fieldset disabled={exporting} className="editor-fields">
                    {tab === "script" ? (
                      <>
                        <div className="section-title">
                          <div>
                            <h2>What’s your story?</h2>
                            <p>
                              Bring your own words. We’ll help set the scene.
                            </p>
                          </div>
                          <span className="step-tag">01 / SCRIPT</span>
                        </div>
                        <label htmlFor="title">Video title</label>
                        <input
                          id="title"
                          maxLength={100}
                          placeholder="Give your story a name"
                          value={project.title}
                          onChange={(e) => change({ title: e.target.value })}
                        />
                        <div className="label-row">
                          <label htmlFor="script">Your script</label>
                          <button className="text-button" onClick={useSample}>
                            Try an example
                          </button>
                        </div>
                        <div className="script-box">
                          <textarea
                            id="script"
                            maxLength={3500}
                            placeholder="A good video starts with a thought. What do you want to say?\n\nWrite or paste your script here…"
                            value={project.script}
                            onChange={(e) => change({ script: e.target.value })}
                          />
                          <div className="script-footer">
                            <span>
                              {project.script.trim()
                                ? project.script.trim().split(/\s+/).length
                                : 0}{" "}
                              words
                            </span>
                            <span>
                              Up to 3 minutes{" "}
                              <span className="dot-separator">·</span> One
                              sentence per scene
                            </span>
                          </div>
                        </div>
                        <label>Video format</label>
                        <div className="format-options">
                          <button
                            aria-pressed={project.format === "portrait"}
                            className={
                              project.format === "portrait"
                                ? "format-option chosen"
                                : "format-option"
                            }
                            onClick={() => change({ format: "portrait" })}
                          >
                            <span className="format-symbol portrait" />
                            <div>
                              <strong>
                                Portrait <small>9:16</small>
                              </strong>
                              <span>Shorts, Reels & TikTok</span>
                            </div>
                            {project.format === "portrait" && (
                              <Icon name="check" size={17} />
                            )}
                          </button>
                          <button
                            aria-pressed={project.format === "landscape"}
                            className={
                              project.format === "landscape"
                                ? "format-option chosen"
                                : "format-option"
                            }
                            onClick={() => change({ format: "landscape" })}
                          >
                            <span className="format-symbol landscape" />
                            <div>
                              <strong>
                                Landscape <small>16:9</small>
                              </strong>
                              <span>YouTube & presentations</span>
                            </div>
                            {project.format === "landscape" && (
                              <Icon name="check" size={17} />
                            )}
                          </button>
                        </div>
                        <label>Caption style</label>
                        <div className="style-options">
                          {styles.map((s) => (
                            <button
                              key={s.id}
                              aria-pressed={project.style === s.id}
                              className={`style-option ${project.style === s.id ? "chosen" : ""}`}
                              onClick={() => change({ style: s.id })}
                            >
                              <span className={`type-sample ${s.id}`}>
                                {s.id === "bold" ? (
                                  <b>YOUR STORY</b>
                                ) : s.id === "editorial" ? (
                                  "Your story."
                                ) : (
                                  "Your story."
                                )}
                              </span>
                              <strong>{s.title}</strong>
                              <small>{s.note}</small>
                            </button>
                          ))}
                        </div>
                        <div className="editor-bottom">
                          <span>
                            <Icon name="film" size={16} /> Editable scenes. No
                            credits needed.
                          </span>
                          <button
                            className="primary-button"
                            onClick={build}
                            disabled={!project.script.trim() || saving}
                          >
                            {saving
                              ? "Saving…"
                              : project.scenes.length
                                ? "Rebuild storyboard"
                                : "Create storyboard"}
                            <Icon name="film" size={17} />
                          </button>
                        </div>
                        {project.scenes.length > 0 && (
                          <p className="field-help">
                            Rebuilding replaces scene edits and images with a
                            fresh storyboard.
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="section-title">
                          <div>
                            <h2>Give every scene a little life.</h2>
                            <p>
                              Add your images, adjust the words, set the pace.
                            </p>
                          </div>
                          <span className="step-tag">02 / SCENES</span>
                        </div>
                        <div className="scene-strip">
                          {project.scenes.map((s, i) => (
                            <button
                              key={s.id}
                              className={`scene-tile ${i === selected ? "chosen" : ""}`}
                              onClick={() => chooseScene(i)}
                            >
                              <span className="scene-thumb">
                                {s.image ? (
                                  <img src={s.image} alt="" />
                                ) : (
                                  <Icon name="image" size={23} />
                                )}
                                <span>{time(s.duration)}</span>
                              </span>
                              <span>Scene {i + 1}</span>
                            </button>
                          ))}
                          <button
                            className="add-scene"
                            disabled={project.scenes.length >= 24}
                            onClick={() => {
                              const scenes = [
                                ...project.scenes,
                                {
                                  id: crypto.randomUUID(),
                                  text: "Your next scene.",
                                  duration: 3,
                                  image: "",
                                },
                              ];
                              change({ scenes });
                              setSelected(scenes.length - 1);
                              setPosition(total);
                            }}
                          >
                            <Icon name="plus" />
                            <span>Add scene</span>
                          </button>
                        </div>
                        {scene && (
                          <div className="scene-editor">
                            <div className="label-row">
                              <h3>Scene {selected + 1}</h3>
                              <div className="scene-tools">
                                <button
                                  className="text-button"
                                  disabled={selected === 0}
                                  onClick={() => moveScene(-1)}
                                >
                                  Move earlier
                                </button>
                                <button
                                  className="text-button"
                                  disabled={
                                    selected === project.scenes.length - 1
                                  }
                                  onClick={() => moveScene(1)}
                                >
                                  Move later
                                </button>
                                <button
                                  className="icon-button"
                                  aria-label="Delete scene"
                                  disabled={project.scenes.length < 2}
                                  onClick={() => {
                                    const next = project.scenes.filter(
                                      (s) => s.id !== scene.id,
                                    );
                                    change({ scenes: next });
                                    setSelected(0);
                                    setPosition(0);
                                  }}
                                >
                                  <Icon name="trash" size={17} />
                                </button>
                              </div>
                            </div>
                            <label htmlFor="caption">Caption</label>
                            <textarea
                              id="caption"
                              maxLength={180}
                              value={scene.text}
                              onChange={(e) =>
                                updateScene(scene.id, { text: e.target.value })
                              }
                            />
                            <div className="scene-setting-row">
                              <label
                                className="duration-input"
                                htmlFor="duration"
                              >
                                Duration{" "}
                                <span>
                                  <input
                                    id="duration"
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={scene.duration}
                                    onChange={(e) => {
                                      const n = Number(e.target.value);
                                      if (Number.isFinite(n))
                                        updateScene(scene.id, {
                                          duration: Math.min(
                                            20,
                                            Math.max(1, n),
                                          ),
                                        });
                                    }}
                                  />{" "}
                                  seconds
                                </span>
                              </label>
                              <label className="upload-button">
                                <Icon name="upload" size={17} />{" "}
                                {scene.image ? "Replace image" : "Upload image"}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={(e) => {
                                    upload(e.target.files?.[0]);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            </div>
                            <div className="scene-assets">
                              <span>Or try sample photography</span>
                              <button
                                onClick={() =>
                                  updateScene(scene.id, {
                                    image: "/studio/forest.jpg",
                                  })
                                }
                              >
                                <img src="/studio/forest.jpg" alt="Forest" />
                              </button>
                              <button
                                onClick={() =>
                                  updateScene(scene.id, {
                                    image: "/studio/mountain.jpg",
                                  })
                                }
                              >
                                <img
                                  src="/studio/mountain.jpg"
                                  alt="Mountain"
                                />
                              </button>
                              {scene.image && (
                                <button
                                  className="text-button"
                                  onClick={() =>
                                    updateScene(scene.id, { image: "" })
                                  }
                                >
                                  Remove image
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        <div className="audio-row">
                          <span className="audio-symbol">
                            <Icon name="mic" />
                          </span>
                          <div>
                            <strong>
                              {project.audioName ||
                                "Add a voiceover or soundtrack"}
                            </strong>
                            <p>
                              {project.audio
                                ? "Included in preview and export. Trimmed to video length."
                                : "Upload your own audio. MP3 or WAV, up to 20 MB."}
                            </p>
                          </div>
                          {project.audio ? (
                            <button
                              className="icon-button"
                              aria-label="Remove audio"
                              onClick={() =>
                                change({
                                  audio: undefined,
                                  audioName: undefined,
                                })
                              }
                            >
                              <Icon name="close" size={18} />
                            </button>
                          ) : (
                            <label className="upload-button compact">
                              Upload
                              <input
                                type="file"
                                accept="audio/*"
                                onChange={(e) => {
                                  attachAudio(e.target.files?.[0]);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          )}
                        </div>
                        <div className="editor-bottom">
                          <span>
                            <Icon name="clock" size={16} />
                            {project.scenes.length} scenes · {time(total)} total
                          </span>
                          <button
                            className="primary-button"
                            onClick={() => save()}
                            disabled={saving || !dirty}
                          >
                            <Icon name="save" size={17} />
                            {saving
                              ? "Saving…"
                              : dirty
                                ? "Save changes"
                                : "All changes saved"}
                          </button>
                        </div>
                      </>
                    )}
                  </fieldset>
                </div>
                <aside className="preview-panel">
                  <div className="preview-heading">
                    <h2>Preview</h2>
                    <span>
                      {project.format === "portrait" ? "9:16" : "16:9"}
                    </span>
                  </div>
                  <div className={`preview-stage ${project.format}`}>
                    <canvas
                      ref={canvas}
                      width={project.format === "portrait" ? 720 : 1280}
                      height={project.format === "portrait" ? 1280 : 720}
                      aria-label="Video scene preview"
                    />
                    {!project.scenes.length && (
                      <span className="sample-label">SAMPLE PREVIEW</span>
                    )}
                  </div>
                  <div className="player-controls">
                    <button
                      className="icon-button"
                      aria-label={playing ? "Pause preview" : "Play preview"}
                      disabled={!project.scenes.length || exporting}
                      onClick={() => {
                        if (position >= total) setPosition(0);
                        setPlaying(!playing);
                      }}
                    >
                      <Icon name={playing ? "pause" : "play"} size={17} />
                    </button>
                    <input
                      aria-label="Video timeline"
                      type="range"
                      min={0}
                      max={total || 1}
                      step={0.1}
                      value={Math.min(position, total)}
                      disabled={!project.scenes.length || exporting}
                      onChange={(e) => {
                        setPlaying(false);
                        setPosition(Number(e.target.value));
                      }}
                    />
                    <span>
                      {time(position)} / {time(total)}
                    </span>
                  </div>
                  {project.audio && (
                    <audio ref={audio} src={project.audio} preload="metadata" />
                  )}
                  <div className="preview-details">
                    <span>
                      <Icon name="film" size={15} />
                      {project.format === "portrait"
                        ? "720 × 1280"
                        : "1280 × 720"}
                    </span>
                    <span>30 fps</span>
                  </div>
                  <button
                    className="primary-button export-button"
                    onClick={exportVideo}
                    disabled={!project.scenes.length || exporting}
                  >
                    <Icon name="download" size={18} />
                    {exporting ? `Rendering ${progress}%` : "Export video"}
                  </button>
                  <p className="preview-footnote">
                    {project.scenes.length
                      ? "Renders on your device. WebM or MP4, depending on your browser."
                      : "Create your storyboard to start editing."}
                  </p>
                </aside>
              </section>
              <div className="studio-footer">
                <span>GOOD STORIES START WITH YOU.</span>
                <button className="text-button" onClick={() => setHelp(true)}>
                  <Icon name="headphones" size={16} />
                  Need a hand getting started?
                </button>
              </div>
            </>
          )}
          {view === "library" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">YOUR WORKSPACE</div>
                  <h1>
                    My videos
                    <span className="title-count">{projects.length}</span>
                  </h1>
                  <p>
                    A home for your ideas, works in progress, and next big
                    thing.
                  </p>
                </div>
                <button
                  className="primary-button"
                  onClick={fresh}
                  disabled={exporting}
                >
                  <Icon name="plus" size={18} />
                  New video
                </button>
              </div>
              <div className="library-toolbar">
                <span>
                  {projects.length} saved{" "}
                  {projects.length === 1 ? "project" : "projects"}
                </span>
                <label className="search-input">
                  <Icon name="search" size={18} />
                  <input
                    aria-label="Search videos"
                    placeholder="Find a video…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
              </div>
              {projects.length === 0 ? (
                <div className="empty-library">
                  <span className="empty-icon">
                    <Icon name="film" size={34} />
                  </span>
                  <h2>Your first story is waiting.</h2>
                  <p>
                    Start with a script. Your saved videos will appear here.
                  </p>
                  <button className="primary-button" onClick={fresh}>
                    Create your first video
                  </button>
                </div>
              ) : (
                <div className="project-grid">
                  {projects
                    .filter((p) =>
                      p.title.toLowerCase().includes(search.toLowerCase()),
                    )
                    .map((p) => (
                      <article className="project-card" key={p.id}>
                        <button
                          className="project-poster"
                          onClick={() => open(p)}
                        >
                          <div>
                            {p.scenes[0]?.image ? (
                              <img src={p.scenes[0].image} alt="" />
                            ) : (
                              <Icon name="film" size={35} />
                            )}
                          </div>
                          <span className="poster-play">
                            <Icon name="play" />
                          </span>
                          <span className="project-duration">
                            {time(duration(p))}
                          </span>
                        </button>
                        <div className="project-info">
                          <button onClick={() => open(p)}>
                            <h2>{p.title}</h2>
                          </button>
                          <button
                            className="icon-button"
                            aria-label={`Delete ${p.title}`}
                            onClick={() => setConfirmDelete(p.id)}
                          >
                            <Icon name="trash" size={17} />
                          </button>
                        </div>
                        <p>
                          {p.format === "portrait" ? "Portrait" : "Landscape"} ·{" "}
                          {p.scenes.length} scenes ·{" "}
                          {new Date(p.updatedAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </article>
                    ))}
                </div>
              )}
              {projects.length > 0 &&
                !projects.some((p) =>
                  p.title.toLowerCase().includes(search.toLowerCase()),
                ) && (
                  <div className="empty-library">
                    <h2>No videos found.</h2>
                    <p>Try another title.</p>
                  </div>
                )}
            </>
          )}
          {view === "settings" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">MAKE YOURSELF AT HOME</div>
                  <h1>Workspace settings.</h1>
                  <p>A few things to know about your studio.</p>
                </div>
              </div>
              <div className="settings-grid">
                <section className="settings-card">
                  <Icon name="save" size={25} />
                  <h2>Saved on this device</h2>
                  <p>
                    Projects and uploaded media are stored in this browser using
                    IndexedDB. They won’t sync across devices. Clearing site
                    data removes saved projects.
                  </p>
                  <button
                    className="secondary-button"
                    onClick={() =>
                      download(
                        new Blob([JSON.stringify(projects, null, 2)], {
                          type: "application/json",
                        }),
                        "vidlash-workspace.json",
                      )
                    }
                    disabled={!projects.length}
                  >
                    <Icon name="download" size={17} />
                    Back up workspace
                  </button>
                  <p className="field-help">
                    JSON backup includes your scripts and uploaded media.
                  </p>
                </section>
                <section className="settings-card">
                  <Icon name="user" size={25} />
                  <h2>Your account</h2>
                  <p>
                    Sign in with Supabase to manage your account and profile.
                    Studio drafts currently stay in your browser, even when
                    you’re signed in.
                  </p>
                  <Link className="secondary-button" href="/account">
                    Manage account
                  </Link>
                </section>
                <section className="settings-card">
                  <Icon name="mic" size={25} />
                  <h2>AI generation</h2>
                  <p>
                    Automatic script writing, image generation, and voice
                    synthesis need an AI provider connection. This version uses
                    your script, scene images, and uploaded audio.
                  </p>
                  <span className="connection-label">
                    Provider connection pending
                  </span>
                </section>
                <section className="settings-card">
                  <Icon name="folder" size={25} />
                  <h2>Restore a backup</h2>
                  <p>
                    Bring projects back into this workspace from a Vidlash JSON
                    backup. Existing projects with the same ID will be replaced.
                  </p>
                  <label className="secondary-button">
                    Import backup
                    <input
                      className="hidden-input"
                      type="file"
                      accept="application/json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          if (file.size > 100 * 1024 * 1024)
                            throw new Error("Backup must be under 100 MB.");
                          const data = JSON.parse(await file.text());
                          if (
                            !Array.isArray(data) ||
                            data.length > 100 ||
                            !data.every(validProject)
                          )
                            throw new Error(
                              "Choose a valid Vidlash workspace backup.",
                            );
                          for (const p of data) await storeProject(p);
                          await refresh();
                          setMessage(`${data.length} projects restored.`);
                        } catch (error) {
                          setMessage((error as Error).message);
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          <button
            className="icon-button"
            aria-label="Dismiss message"
            onClick={() => setMessage("")}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      )}
      {(exporting || exported) && (
        <div className="modal-overlay">
          <section
            className="modal export-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-title"
          >
            <span className={`export-emblem ${exporting ? "rendering" : ""}`}>
              <Icon name={exporting ? "film" : "check"} size={29} />
            </span>
            <div className="eyebrow">
              {exporting ? "BRINGING IT ALL TOGETHER" : "THAT’S A WRAP"}
            </div>
            <h2 id="export-title">
              {exporting ? "Rendering your video." : "Your story is ready."}
            </h2>
            <p>
              {exporting
                ? "Keep this tab open while your device renders the scenes."
                : "Download your video and share it with the world."}
            </p>
            <div
              className="render-progress"
              role="progressbar"
              aria-label="Video export progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <div className="render-meta">
              <span>{project.title || "Untitled video"}</span>
              <strong>{progress}%</strong>
            </div>
            <div className="render-checklist">
              <span>
                <Icon name="check" />
                Script split into {project.scenes.length} scenes
              </span>
              <span>
                <Icon name="check" />
                Images and captions prepared
              </span>
              <span>
                <Icon name={exporting ? "clock" : "check"} />
                {exporting
                  ? "Encoding video frames"
                  : "Video encoded and ready to download"}
              </span>
            </div>
            <div className="modal-actions">
              {exporting ? (
                <button
                  className="secondary-button"
                  onClick={() => {
                    abort.current?.abort();
                  }}
                >
                  Cancel export
                </button>
              ) : (
                <>
                  <button
                    className="secondary-button"
                    onClick={() => setExported(null)}
                  >
                    Back to studio
                  </button>
                  <button className="primary-button" onClick={downloadVideo}>
                    <Icon name="download" size={17} />
                    Download video
                  </button>
                </>
              )}
            </div>
            <small>
              {exporting
                ? `Exports run in real time. This video is ${time(total)} long.`
                : `${exported?.type.includes("mp4") ? "MP4" : "WebM"} · ${((exported?.size || 0) / 1024 / 1024).toFixed(1)} MB · ${time(total)}`}
            </small>
          </section>
        </div>
      )}
      {help && (
        <div className="modal-overlay" onClick={() => setHelp(false)}>
          <section
            className="modal help-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              aria-label="Close help"
              onClick={() => setHelp(false)}
            >
              <Icon name="close" />
            </button>
            <div className="eyebrow">A QUICK TOUR</div>
            <h2 id="help-title">From a thought to a video.</h2>
            <div className="help-step">
              <Icon name="script" />
              <div>
                <h3>Start with your words</h3>
                <p>
                  Write a script, name your video, and choose a format and
                  caption style.
                </p>
              </div>
            </div>
            <div className="help-step">
              <Icon name="image" />
              <div>
                <h3>Make the scenes yours</h3>
                <p>
                  Create a storyboard. Add images, edit captions, reorder
                  scenes, and upload a voiceover or soundtrack.
                </p>
              </div>
            </div>
            <div className="help-step">
              <Icon name="download" />
              <div>
                <h3>Preview, export, share</h3>
                <p>
                  Play your video, then export. Keep the tab open while your
                  browser records it. Your download format depends on browser
                  support.
                </p>
              </div>
            </div>
            <div className="help-note">
              Drafts save on this device when you create a storyboard or select
              Save changes. Back them up in Settings. Use images and audio you
              have permission to publish.
            </div>
            <button className="primary-button" onClick={() => setHelp(false)}>
              Let’s make something
            </button>
          </section>
        </div>
      )}
      {(confirmDelete || confirmNew) && (
        <div className="modal-overlay">
          <section
            className="modal small-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <h2 id="confirm-title">
              {confirmDelete ? "Delete this video?" : "Start a new video?"}
            </h2>
            <p>
              {confirmDelete
                ? "This removes the saved project from this browser. Downloaded videos will stay on your device."
                : "You have unsaved changes. Save them before starting again, or discard them below."}
            </p>
            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => {
                  setConfirmDelete(null);
                  setConfirmNew(false);
                }}
              >
                Keep editing
              </button>
              <button
                className="primary-button"
                onClick={async () => {
                  if (confirmDelete) {
                    try {
                      await deleteProject(confirmDelete);
                      await refresh();
                      if (project.id === confirmDelete) {
                        setProject(blank());
                        setDirty(false);
                      }
                      setConfirmDelete(null);
                    } catch (e) {
                      setMessage((e as Error).message);
                    }
                  } else reset();
                }}
              >
                {confirmDelete ? "Delete project" : "Discard & start new"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
function validProject(p: unknown): p is Project {
  if (!p || typeof p !== "object") return false;
  const v = p as Project;
  return (
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.title === "string" &&
    typeof v.script === "string" &&
    typeof v.updatedAt === "string" &&
    ["portrait", "landscape"].includes(v.format) &&
    ["editorial", "bold", "minimal"].includes(v.style) &&
    (v.audio === undefined ||
      (typeof v.audio === "string" && v.audio.startsWith("data:audio/"))) &&
    Array.isArray(v.scenes) &&
    v.scenes.length <= 24 &&
    v.scenes.every(
      (s) =>
        typeof s.id === "string" &&
        typeof s.text === "string" &&
        s.text.length <= 300 &&
        Number.isFinite(s.duration) &&
        s.duration >= 1 &&
        s.duration <= 20 &&
        typeof s.image === "string" &&
        (!s.image ||
          s.image.startsWith("data:image/") ||
          ["/studio/forest.jpg", "/studio/mountain.jpg"].includes(s.image)),
    )
  );
}
