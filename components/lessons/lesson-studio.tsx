"use client";

import Image from "next/image";
import type { UserSnapshot } from "@/lib/account-snapshot";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { CircleAlert, Clapperboard, Coins, Film, LoaderCircle, Plus, Trash2, X } from "lucide-react";
import Brand from "@/components/brand";
import { Sidebar, SidebarLink } from "@/components/ui/sidebar";
import PrivateDraftBoundary from "@/components/private-draft-boundary";
import { useBilling } from "@/components/billing/use-billing";
import { IDEA_COST, startCost } from "@/lib/billing/pricing";
import { CAPTION_STYLES, DEFAULT_CAPTION_STYLE } from "@/lib/lessons/caption-styles";
import { isVideoTemplate } from "@/lib/lessons/templates";
import type { Catalog, LessonJob } from "@/lib/lessons/types";
import { lessonIssues, lessonMessage } from "@/lib/lessons/messages";
import { takePendingTopic } from "@/lib/pending-topic";
import { privateDraftActive, privateDraftSession, readPrivateTabDraft, writePrivateTabDraft } from "@/lib/private-draft-session";
import Composer from "./composer";
import AccountMenu from "./account-menu";
import SocialPanel from "./social-panel";
import LessonDetails, { clearLessonDraft, hasLessonDraft } from "./lesson-details";
import { libraryLocation, progressText, versionGroups, videoInfo } from "./lesson-info";
import styles from "./studio.module.css";

export type Draft = Pick<LessonJob, "prompt" | "duration" | "parentId" | "captionStyle" | "captionOnly" | "template"> & {
  notes?: string;
  inactiveNotes?: string;
  inactivePrompt?: string;
  previousQuestion?: string;
};
export type Submit = (draft: Draft) => void;
type RequestData = Draft & { id: string; clearDraft: boolean; editId?: string };
type Problem = { message: string; retry?: RequestData };
type Library = { jobs: LessonJob[]; generation: boolean };

const api = "/api/lessons";
const empty: Draft = { prompt: "", duration: 30, captionStyle: DEFAULT_CAPTION_STYLE };

// Local network previews may use HTTP, where randomUUID is unavailable.
function requestId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

function openVideo(id: string) {
  window.location.hash = `watch/${id}`;
}

// An interrupted edit belongs to its original video, even when another
// draft is opened in the same tab before the connection returns.
function onRequestPage(request: Pick<RequestData, "editId" | "parentId">, view: string) {
  const origin = request.editId ?? request.parentId;
  return origin ? view === `#watch/${origin}` : view !== "#videos" && !view.startsWith("#watch/");
}

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

function save(key: string, value?: unknown) {
  return writePrivateTabDraft(key, value === undefined ? undefined : JSON.stringify(value));
}

function readDraft(key: string): (Draft & { id?: string; clearDraft?: boolean; editId?: string }) | undefined {
  try {
    const draft = JSON.parse(readPrivateTabDraft(key) ?? "null");
    if (
      typeof draft?.prompt === "string" &&
      [30, 60].includes(draft.duration) &&
      (draft.captionStyle === undefined || CAPTION_STYLES.includes(draft.captionStyle)) &&
      (draft.template === undefined || isVideoTemplate(draft.template)) &&
      (draft.captionOnly === undefined || draft.captionOnly === true) &&
      (draft.notes === undefined || typeof draft.notes === "string") &&
      (draft.inactiveNotes === undefined || typeof draft.inactiveNotes === "string") &&
      (draft.inactivePrompt === undefined || typeof draft.inactivePrompt === "string") &&
      (draft.previousQuestion === undefined || typeof draft.previousQuestion === "string") &&
      (draft.editId === undefined || typeof draft.editId === "string") &&
      (draft.clearDraft === undefined || typeof draft.clearDraft === "boolean") &&
      (draft.parentId === undefined || typeof draft.parentId === "string") &&
      (draft.id === undefined || typeof draft.id === "string")
    )
      return draft;
  } catch {
    /* Ignore a corrupt draft. */
  }
}

class ServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function Poster({ id }: { id: string }) {
  const [missing, setMissing] = useState(false);
  return missing
    ? <span className={styles.smallPoster}><Film size={19} aria-hidden="true" /></span>
    : <Image src={`${api}/${id}/poster.jpg`} unoptimized width={48} height={85} alt="" onError={() => setMissing(true)} />;
}

function validJob(job: LessonJob) {
  if (!job || typeof job.id !== "string" || typeof job.prompt !== "string" ||
      !Number.isFinite(Date.parse(job.createdAt)) || typeof job.stage !== "string" || !Number.isFinite(job.progress) ||
      !["queued", "running", "done", "failed"].includes(job.status)) return false;
  const lesson = job.lesson;
  if (!lesson) return job.status !== "done";
  return typeof lesson.title === "string" && Array.isArray(lesson.sources) &&
    lesson.sources.every(link => typeof link === "string") &&
    Array.isArray(lesson.scenes) && lesson.scenes.length > 0 &&
    lesson.scenes.every(scene => typeof scene?.heading === "string" && typeof scene.narration === "string");
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20000), ...options });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const messages: Record<number, string> = {
      400: "Check the title and text, then try again.",
      401: "Your session ended. Reopen VidLash.",
      403: "Open VidLash in its own tab to make changes.",
      404: "This video is no longer available.",
      409: "This video changed. Reopen it from My videos.",
      413: "Shorten your question or script.",
      422: "Add a specific topic or paste a script.",
      429: lessonIssues.busy,
    };
    const fallback = options.method === "DELETE" ? "Couldn’t remove this video. Try again."
      : options.method === "POST" ? "Couldn’t confirm your request."
      : "Couldn’t load your videos.";
    throw new ServiceError(lessonMessage(body?.error, messages[res.status] ?? fallback), res.status);
  }
  const valid = options.method === "POST" ? validJob(body?.job)
    : options.method === "DELETE" ? body?.ok === true
    : typeof body?.generation === "boolean" && Array.isArray(body?.jobs) && body.jobs.every(validJob);
  if (!valid) throw new ServiceError(options.method ? "Couldn’t confirm the change." : "Couldn’t load your videos.", 502);
  return body;
}

function errorMessage(error: unknown) {
  if (error instanceof ServiceError) return error.message;
  return error instanceof Error && error.name === "TimeoutError"
    ? "The request timed out. Try again."
    : "Connection lost. Check your network.";
}

function creating(job: LessonJob) {
  return job.status === "running" || job.status === "queued";
}

type WorkspaceProps = { catalog: Catalog; publishingEnabled?: boolean; initialUser: UserSnapshot };

function draftOwner(snapshot: UserSnapshot) {
  if (snapshot === "guest") return "guest";
  return snapshot && typeof snapshot === "object" ? snapshot.draftOwner || null : null;
}

export default function LessonStudio(props: WorkspaceProps) {
  return <PrivateDraftBoundary>
    <AccountWorkspace key={draftOwner(props.initialUser)} {...props} />
  </PrivateDraftBoundary>;
}

function AccountWorkspace({ initialUser, ...props }: WorkspaceProps) {
  const billing = useBilling({ initialUser, notifyLowBalance: true });
  const owner = draftOwner(billing.snapshot);
  // A new identity gets a new in-memory editor as well as a clean storage scope.
  if (billing.snapshot === null) return <p role="status">Loading your workspace…</p>;
  return <LessonWorkspace key={owner} {...props} billing={billing} owner={owner} />;
}

function LessonWorkspace({ catalog, publishingEnabled = false, billing, owner }: Omit<WorkspaceProps, "initialUser"> & {
  billing: ReturnType<typeof useBilling>; owner: string | null;
}) {
  const router = useRouter();
  const mounted = useRef(false);
  useLayoutEffect(() => {
    privateDraftSession()?.bindOwner(owner);
    mounted.current = true;
    return () => { mounted.current = false; };
  }, [owner]);
  const activeEditor = useCallback(() => mounted.current && privateDraftActive(), []);
  const { balance, openPlans, openCreditPrompt, refresh: refreshBilling } = billing;
  const getCredits = balance !== null && balance < IDEA_COST ? openCreditPrompt : undefined;
  const view = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  const selectedId = view.startsWith("#watch/") ? view.slice(7) : "";
  const [library, setLibrary] = useState<Library>();
  const [draft, setDraft] = useState<Draft>(empty);
  const [draftVersion, setDraftVersion] = useState(0);
  const [draftAtRisk, setDraftAtRisk] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Problem>();
  const [loadError, setLoadError] = useState("");
  const offline = Boolean(loadError);
  const problem = failure?.retry && (!onRequestPage(failure.retry, view) || (!library && !offline))
    ? undefined : failure;
  const retryAvailable = !!problem?.retry;
  const [notice, setNotice] = useState("");
  const lastRequest = useRef<RequestData | undefined>(undefined);
  const nextNotice = useRef("");
  const busy = useRef(false);
  const refreshing = useRef(0);
  const requestSeq = useRef(0);
  const jobs = library?.jobs ?? [];
  const active = jobs.some(creating);
  const selected = jobs.find((job) => job.id === selectedId);
  const main = useRef<HTMLElement>(null);
  const rendering = useRef<string[]>([]);

  // A worker failure or a cancellation can return credits while another
  // video is still rendering. Refresh once on that change, not on each poll.
  useEffect(() => {
    if (!library) return;
    if (rendering.current.some(id => !library.jobs.some(job => job.id === id && job.status !== "failed"))) {
      void refreshBilling();
    }
    rendering.current = library.jobs.filter(creating).map(job => job.id);
  }, [library, refreshBilling]);

  useEffect(() => {
    if (problem) main.current?.querySelector("[data-request-error]")?.scrollIntoView({ block: "nearest" });
  }, [problem]);

  const refresh = useCallback(async (navigating = false) => {
    // A read started before navigation can be missing the newly selected job.
    if (!activeEditor() || (refreshing.current && !navigating)) return;
    const token = ++requestSeq.current;
    refreshing.current = token;
    try {
      const result = await request<Library>(api);
      if (!activeEditor() || token !== requestSeq.current) return;
      setLibrary(result);
      setLoadError("");
      const interrupted = readDraft("vidlash-submission");
      if (!busy.current && interrupted?.id && result.jobs.some((job) => job.id === interrupted.id)) {
        void refreshBilling();
        save("vidlash-submission");
        lastRequest.current = undefined;
        setFailure(undefined);
        if (interrupted.clearDraft ?? !interrupted.parentId) {
          save("vidlash-draft");
          setDraft(empty);
          setDraftAtRisk(false);
          setDraftVersion((n) => n + 1);
        }
        if (interrupted.editId) clearLessonDraft(interrupted.editId);
        if (onRequestPage(interrupted, window.location.hash)) openVideo(interrupted.id);
      }
    } catch (error) {
      if (activeEditor() && token === requestSeq.current) setLoadError(errorMessage(error));
    } finally {
      if (refreshing.current === token) refreshing.current = 0;
    }
  }, [activeEditor, refreshBilling]);

  useEffect(() => {
    const sync = () => {
      if (!document.hidden) void refresh();
    };
    queueMicrotask(() => void refresh());
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
    };
  }, [refresh]);

  useEffect(() => {
    if (!active && !offline) return;
    let stopped = false;
    const interval = offline ? 5000 : 1800;
    async function tick() {
      if (!busy.current) await refresh();
      if (!stopped) timer = window.setTimeout(tick, interval);
    }
    let timer = window.setTimeout(tick, interval);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [active, offline, refresh]);

  useEffect(() => {
    const location = new URL(window.location.href);
    let topic = location.searchParams.get("topic")?.trim();
    if (topic) {
      location.searchParams.delete("topic");
      window.history.replaceState(window.history.state, "", location);
    }
    try {
      const pending = takePendingTopic();
      topic ||= pending;
    } catch {
      /* Storage is optional. */
    }
    if (topic) save("vidlash-submission");
    const interrupted = readDraft("vidlash-submission");
    if (interrupted?.id) {
      const data = {
        ...interrupted,
        id: interrupted.id,
        clearDraft: interrupted.clearDraft ?? !interrupted.parentId,
      };
      lastRequest.current = data;
      queueMicrotask(() => {
        setFailure({ message: "Couldn’t confirm your last request.", retry: data });
      });
    }
    const saved = readDraft("vidlash-draft");
    const script = saved?.notes !== undefined;
    const prior = script ? saved.inactivePrompt : saved?.prompt;
    const restored = topic ? {
      ...empty,
      ...saved,
      prompt: topic,
      notes: undefined,
      inactiveNotes: script ? saved.notes : saved?.inactiveNotes,
      inactivePrompt: script ? saved.prompt : saved?.inactivePrompt,
      previousQuestion: saved?.previousQuestion ?? (prior !== topic ? prior : undefined),
    } : saved;
    if (restored) {
      save("vidlash-draft", restored);
      // Restore the draft after hydration without touching server-rendered markup.
      queueMicrotask(() => {
        setDraft(restored);
        setDraftVersion((n) => n + 1);
      });
    }
    const navigate = () => {
      setFailure((current) => current?.retry ? current : undefined);
      setNotice(nextNotice.current);
      nextNotice.current = "";
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      void refresh(true);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [refresh]);

  function dismissProblem() {
    if (failure?.retry && !onRequestPage(failure.retry, view)) return;
    setFailure(undefined);
    // A dismissed or edited request must not redirect a new draft on refresh.
    // Keep its ID in memory in case the same submission is deliberately retried.
    if (lastRequest.current && !busy.current) save("vidlash-submission");
  }

  function edit(next: Draft) {
    setDraftAtRisk(!save("vidlash-draft", next));
    setDraft(next);
    dismissProblem();
  }

  async function submit(input: Draft, clearDraft = home, editId = selectedId) {
    // Only a replay of a previously submitted ID can proceed if the library
    // is still unavailable after reloading. Fresh drafts need the initial read.
    const replay = input === lastRequest.current;
    if (!activeEditor() || (!library && !replay) || busy.current) return;
    // A caption-style-only version costs less than a new idea.
    if (!replay && balance !== null && balance < startCost(input.captionOnly)) return openCreditPrompt();
    busy.current = true;
    setPending(true);
    if (!replay) setFailure(undefined);
    setNotice("");
    const payload = {
      prompt: input.prompt.trim(),
      duration: input.duration,
      captionStyle: input.captionStyle,
      captionOnly: input.captionOnly,
      parentId: input.parentId,
      template: input.notes === undefined ? input.template : undefined,
      notes: input.notes?.trim(),
    };
    // A lost response may still have started the render. Reuse the same job ID when resending.
    const prior = lastRequest.current;
    const id =
      prior &&
      prior.prompt === payload.prompt &&
      prior.notes === payload.notes &&
      prior.captionStyle === payload.captionStyle &&
      prior.captionOnly === payload.captionOnly &&
      prior.parentId === payload.parentId &&
      prior.template === payload.template &&
      prior.duration === payload.duration
        ? prior.id
        : requestId();
    const data = { ...payload, id };
    lastRequest.current = { ...data, clearDraft, editId };
    save("vidlash-submission", lastRequest.current);
    try {
      const { job } = await request<{ job: LessonJob }>(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!activeEditor()) return;
      if (job.id !== id) throw new ServiceError("Couldn’t confirm the video. Retry.", 502);
      void refreshBilling();
      setFailure(undefined);
      lastRequest.current = undefined;
      save("vidlash-submission");
      requestSeq.current++;
      setLoadError("");
      setLibrary((old) => ({
        generation: old?.generation ?? false,
        jobs: [job, ...(old?.jobs.filter((item) => item.id !== job.id) ?? [])],
      }));
      if (clearDraft) {
        save("vidlash-draft");
        setDraft(empty);
        setDraftAtRisk(false);
        setDraftVersion((n) => n + 1);
      }
      if (editId) clearLessonDraft(editId);
      if (onRequestPage({ editId }, window.location.hash)) openVideo(job.id);
    } catch (err) {
      if (!activeEditor()) return;
      // A definitive rejection can be corrected in place. For transport and
      // server failures, preserve the same request across retries and reloads.
      if (err instanceof ServiceError && err.status >= 400 && err.status < 500 && err.status !== 408) {
        save("vidlash-submission");
        lastRequest.current = undefined;
        if (err.status === 401 || err.status === 402) {
          setFailure(undefined);
          if (err.status === 401) router.push("/login");
          else {
            await refreshBilling();
            openCreditPrompt();
          }
          return;
        }
      }
      setFailure({ message: errorMessage(err), retry: lastRequest.current });
      void refresh();
    } finally {
      setPending(false);
      busy.current = false;
    }
  }

  async function remove(id: string, cancel = false) {
    if (!activeEditor() || busy.current) return;
    busy.current = true;
    setPending(true);
    setFailure(undefined);
    setNotice("");
    try {
      await request<{ ok: boolean }>(`${api}/${id}${cancel ? "?cancel=1" : ""}`, {
        method: "DELETE",
      });
      if (!activeEditor()) return;
      requestSeq.current++;
      setLibrary((old) => old && { ...old, jobs: old.jobs.filter((job) => job.id !== id) });
      if (lastRequest.current?.id === id || lastRequest.current?.parentId === id) {
        lastRequest.current = undefined;
        save("vidlash-submission");
      }
      clearLessonDraft(id);
      const message = cancel ? "Video stopped and removed." : "Video deleted.";
      if (cancel && window.location.hash !== "#videos") {
        nextNotice.current = message;
        window.location.replace("#videos");
      } else {
        setNotice(message);
      }
    } catch (err) {
      if (!activeEditor()) return;
      const finished = cancel && err instanceof ServiceError && err.status === 409;
      setFailure({
        message: finished
          ? "Video finished. You can delete it from My videos."
          : errorMessage(err),
      });
      void refresh();
    } finally {
      setPending(false);
      busy.current = false;
    }
  }

  const inLibrary = view === "#videos";
  const home = !inLibrary && !selectedId;
  const credits = balance === null ? "Plans" : balance.toLocaleString("en-US");
  const unit = balance === 1 ? "credit" : "credits";
  const requestError = problem && (
    <div role="alert" data-request-error className={styles.alert}>
      <CircleAlert size={18} aria-hidden="true" />
      <span>{offline && problem.retry
        ? "Couldn’t connect. Your text is still here."
        : problem.message}</span>
      {problem.retry && (
        <button
          disabled={pending}
          onClick={() => {
            const retry = problem.retry;
            if (retry) void submit(retry, retry.clearDraft, retry.editId ?? retry.parentId ?? "");
          }}
        >
          {pending ? "Retrying…" : "Retry"}
        </button>
      )}
      <button aria-label="Dismiss error" disabled={pending} onClick={dismissProblem}>
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  );
  const creator = (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.nav}>
          <a href="#new" aria-label="VidLash home">
            <Brand />
          </a>
          <nav aria-label="Video tools">
            <button
              type="button"
              className={styles.credits}
              onClick={openPlans}
              title="View plans and credit history"
              aria-haspopup="dialog"
              aria-label={balance === null ? "View plans" : `${credits} ${unit}, view plans`}
            >
              <Coins size={16} aria-hidden="true" />
              {credits}
              {balance !== null && <span className={styles.unit}>{unit}</span>}
            </button>
            {billing.paid && <button type="button" className={`${styles.primary} ${styles.buyCredits}`} aria-haspopup="dialog"
              aria-label="Buy more credits" onClick={billing.openCredits}>Buy<span> more</span> credits</button>}
          </nav>
        </div>
      </header>
      <div className={styles.workspace}>
        <Sidebar footer={
          <>
            {balance !== null && (balance < IDEA_COST || !billing.paid) && (
              <div className={styles.creditNotice}>
                {balance < IDEA_COST && <p>{balance.toLocaleString("en-US")} {unit} left</p>}
                <button type="button" aria-haspopup="dialog" onClick={billing.paid ? billing.openCredits : openCreditPrompt}>
                  {billing.paid ? "Buy more credits" : "Get a subscription"}
                </button>
              </div>
            )}
            <AccountMenu email={billing.email} planName={billing.planName} balance={balance} openPlans={openPlans} />
          </>
        }>
          <nav className={styles.workspaceNav} aria-label="Workspace">
            <SidebarLink href="#new" label="Create" active={home} icon={<Plus size={18} aria-hidden="true" />} />
            <SidebarLink href="#videos" label="My videos" active={!home} icon={<Film size={18} aria-hidden="true" />}>
              {active && <span className={styles.dot} role="img" aria-label="Rendering in progress" />}
            </SidebarLink>
            {publishingEnabled && billing.signedIn && <SocialPanel returnLesson={selected?.id} />}
          </nav>
        </Sidebar>
      <main ref={main} tabIndex={-1} className={styles.main}>
        {offline && !problem && (
          <div role="status" className={styles.alert}>
            <CircleAlert size={18} aria-hidden="true" />
            <span>{loadError}</span>
            <button onClick={() => void refresh()}>Retry</button>
          </div>
        )}
        {!home && !selected && requestError}
        {notice && (
          <p className={styles.hint} role="status">
            {notice}
          </p>
        )}
        {home && draftAtRisk && (
          <p role="status" className={styles.alert}>
            Draft not saved. Copy your text before leaving.
          </p>
        )}
        {home ? (
          <Composer
            catalog={catalog}
            myVideos={library && (billing.signedIn || jobs.length > 0) ? <HomeVideos jobs={jobs} /> : undefined}
            key={draftVersion}
            initial={draft}
            generation={library?.generation}
            getCredits={getCredits}
            submit={submit}
            pending={pending}
            onDraft={edit}
            requestError={requestError}
            retryAvailable={retryAvailable}
          />
        ) : !library ? offline ? null : (
          <p className={styles.loading} role="status">
            <LoaderCircle className={styles.spin} size={20} /> Loading your videos…
          </p>
        ) : inLibrary ? (
          <VideoLibrary jobs={jobs} pending={pending} remove={remove} />
        ) : selected ? (
          <LessonDetails
            key={selected.id}
            job={selected}
            jobs={jobs}
            generation={library.generation}
            billing={billing}
            publishingEnabled={publishingEnabled}
            refreshBilling={refreshBilling}
            getCredits={getCredits}
            pending={pending}
            submit={submit}
            cancel={() => remove(selected.id, true)}
            onEdit={dismissProblem}
            requestError={requestError}
            retryAvailable={retryAvailable}
          />
        ) : (
          <div className={styles.center}>
            <h1>Video unavailable</h1>
            <p>
              It may have been deleted, expired after 7 days or saved in another browser or account.
            </p>
            <a className={styles.secondary} href="#videos">
              View my videos
            </a>
          </div>
        )}
        <span role="status" aria-atomic="true" className="sr-only">
          {selected?.status === "done" && selected.lesson ? `Video ready. ${selected.lesson.title}` : ""}
        </span>
      </main>
      </div>
    </div>
  );
  return <>{creator}{billing.panel}</>;
}

function HomeVideos({ jobs }: { jobs: LessonJob[] }) {
  // The library is newest first. Keep active work visible even when older
  // completions would otherwise fill the home preview.
  const recent = [...jobs.filter(creating), ...jobs.filter(job => !creating(job))].slice(0, 4);
  return (
    <section className={styles.homeVideos} aria-labelledby="home-videos-title">
      <header>
        <h2 id="home-videos-title">My videos</h2>
        {jobs.length > 0 && <a href="#videos" className={styles.inlineLink}>View all videos</a>}
      </header>
      {!recent.length ? <p>No videos yet.</p> : (
        <ul>
          {recent.map(job => {
            const title = job.lesson?.title ?? job.prompt;
            const status = job.status === "done" ? "Ready to watch" : job.status === "failed" ? "Failed" : "Processing";
            return (
              <li key={job.id}>
                <a href={`#watch/${job.id}`}>
                  {job.status === "done" ? <Poster id={job.id} /> : (
                    <span className={styles.smallPoster}>
                      {creating(job) ? <LoaderCircle className={styles.spin} size={16} aria-hidden="true" />
                        : <CircleAlert size={16} aria-hidden="true" />}
                    </span>
                  )}
                  <div>
                    <strong>{title}</strong>
                    <span role="status">
                      {status}{creating(job) && ` · ${progressText(job)}`}
                    </span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function madeAt(job: LessonJob) {
  return new Date(job.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function VideoLibrary({
  jobs,
  pending,
  remove,
}: {
  jobs: LessonJob[];
  pending: boolean;
  remove: (id: string) => Promise<void>;
}) {
  const [confirm, setConfirm] = useState("");
  const entries = versionGroups(jobs).flatMap((group) => {
    const ready = group.filter((item) => item.status === "done").reverse();
    return group.map((job, index) => {
      const parent = group.find((item) => item.id === job.parentId);
      const title = creating(job) ? parent?.lesson?.title || job.prompt : job.lesson?.title || job.prompt;
      const version = ready.indexOf(job) + 1;
      const numbered = group.length > 1 && version > 0;
      const status = job.status === "done" ? "Ready" : job.status === "failed" ? "Failed" : progressText(job);
      // The visible line has no internal ID, so the button name carries the row's context.
      const deleteName = ["Delete " + title, numbered && "version " + version, status, ...videoInfo(job).split(" · "), madeAt(job)]
        .filter(Boolean).join(", ");
      return { job, index, title, version, numbered, status, deleteName, latest: ready.length > 1 && version === ready.length };
    });
  });
  // Titles, lengths and times can repeat. Only then add a short ID to the name.
  const names = entries.map((entry) => entry.deleteName);
  for (const entry of entries) {
    if (names.indexOf(entry.deleteName) !== names.lastIndexOf(entry.deleteName))
      entry.deleteName += ", ID " + entry.job.id.slice(0, 8);
  }
  return (
    <section className={styles.library}>
      <h1>My videos</h1>
      {!!jobs.length && <p>Saved {libraryLocation} for 7 days — download to keep a copy. Exports require a paid plan.</p>}
      {!jobs.length ? (
        <div className={styles.center}>
          <Clapperboard size={38} strokeWidth={1.4} aria-hidden="true" />
          <h2>No videos yet</h2>
          <a href="#new" className={styles.primary}>
            <Plus size={17} aria-hidden="true" />
            New video
          </a>
        </div>
      ) : (
        <ul className={styles.list}>
          {entries.map(({ job, index, title, version, numbered, status, deleteName, latest }) => {
            const draft = hasLessonDraft(job);
            return (
              <li key={job.id} data-related={index > 0 || undefined}>
                <a href={`#watch/${job.id}`} className={styles.entry}>
                  {job.status === "done" ? (
                    <Poster id={job.id} />
                  ) : (
                    <span className={styles.smallPoster}>
                      {creating(job) ? (
                        <LoaderCircle size={19} className={styles.spin} />
                      ) : (
                        <CircleAlert size={19} />
                      )}
                    </span>
                  )}
                  <div>
                    <h2>{title}</h2>
                    <p>
                      {numbered && `V${version} · `}
                      {latest && <strong>Latest · </strong>}
                      {status}
                      {draft && <strong> · Draft saved</strong>}
                      {" · "}
                      <time dateTime={job.createdAt}>{madeAt(job)}</time>
                    </p>
                    <p>{videoInfo(job)}</p>
                  </div>
                </a>
                {!creating(job) &&
                  (confirm === job.id ? (
                    <div className={styles.confirm} role="group" aria-label={`Delete ${title}${numbered ? `, version ${version}` : ""}?`}>
                      <span>
                        Delete “{title}”{numbered && ` (V${version})`}{draft && " and its draft"}? Other versions stay.
                      </span>
                      <button
                        className={styles.danger}
                        disabled={pending}
                        onClick={async () => {
                          await remove(job.id);
                          setConfirm("");
                        }}
                      >
                        Delete
                      </button>
                      <button autoFocus disabled={pending} onClick={() => setConfirm("")}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button className={styles.icon} aria-label={deleteName} onClick={() => setConfirm(job.id)}>
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
