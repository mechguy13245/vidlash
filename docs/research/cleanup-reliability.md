# Recovering local media cleanup

The [local worker](../backend.md#rendering-and-retention) stores one render attempt per private directory. A deleted video becomes inaccessible as soon as SQLite commits. If storage is unavailable, its files may remain on disk until a later sweep succeeds. Expiry still removes access at seven days. This guarantee covers the working library on one persistent host.

## What survives a crash

| Event | Recovery |
|---|---|
| Delete, cancel or expire | The transaction that removes the library entry also queues the attempt UUID for cleanup. If SQLite rejects that write, the transaction rolls back. |
| Cancel during rendering | The worker loses permission to publish. Its slot stays reserved until it stops or its heartbeat expires. Cleanup runs again at that point in case the renderer wrote more files. |
| Expire during rendering | The job disappears from reads. The sweep leaves its live directory and slot alone until completion or lease expiry. |
| Reassign a stalled render | The new attempt receives a fresh UUID. The old directory enters cleanup in the same transaction. Failure to remove old media does not fail the replacement. |
| Fail a render | The job keeps its public failure state. Its private directory enters cleanup even if removal fails. |
| Exit during removal | A 90-second claim expires. A worker can repeat the removal safely, including when the directory is already gone. |

The cleanup table stores an attempt UUID, a claim UUID, a failure count and a retry timestamp. A worker checks for a valid attempt UUID and a live or completed video using that directory before removing files. Each sweep processes at most 16 due directories. Retries start at 30 seconds and double up to one hour. Outstanding entries stay queued until successful removal. A later cleanup request for the same directory invalidates an earlier claim.

## Check a backlog

With `VIDLASH_WORKER=1`, startup and the 30-second timer run maintenance even when nobody opens the library. The server must be running and able to write to its private storage. Look for `[lessons] media cleanup deferred, retry scheduled`. This read-only query on the host's `lessons.db` shows aggregate counts without exposing identifiers.

```sql
SELECT count(*) AS pending,
       count(*) FILTER (WHERE failures > 0) AS retrying,
       datetime(min(retryAt) / 1000, 'unixepoch') AS next_attempt_utc
FROM cleanup;
```

If retries persist, check free space, directory permissions and the worker configuration. Restore access, leave the cleanup rows intact and confirm that the count falls on later sweeps. If failures continue, check for inconsistent library records before touching any media. The worker does not scan unrelated directories or recover untracked files left by earlier builds. Downloads, external exports and backups have separate retention requirements.

## Offline verification

Run `npm run test:lessons` on Node 22. The test uses generated fixtures, a temporary SQLite library and a stub renderer. It forces a child process to exit before removing files, advances the stored deadline and starts a fresh worker. It also injects database and filesystem failures, races five cleanup sweeps and verifies that reused request IDs, another library's video and live renders remain safe. The queue test covers 100 FIFO jobs and 500 competing claims. These checks simulate storage faults. They do not measure recovery from physical disk corruption.

A separate local check on 19 December 2026 rendered two short scripts with the same request ID under different owners. The deleting process exited before file removal. After advancing the stored deadline and starting a new worker, the first directory was gone. The second owner's download through `serveFile` matched the original 605,467 bytes. FFmpeg decoded all 156 frames, and the video and audio each ran for 5.2 seconds. The check used a temporary library, macOS speech and the bundled encoder.
