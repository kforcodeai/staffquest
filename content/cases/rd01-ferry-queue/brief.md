# Issue #412: long transcodes run several times and end up dead-lettered (ferry 1.6.0)

**Reported by:** Priya Raman, media platform team
**Component:** `@harbor/ferry` (in-process job queue), used by `media-svc`
**Environment:** Node 22, ferry 1.6.0, default ferry config (`30s` visibility timeout, default heartbeat, `5s` maintenance interval, `maxAttempts: 5`). Two `media-svc` pods, each running its own queue and one worker with `concurrency: 4`.

> Since last week some of our transcode jobs run more than once. The longer ones (anything over roughly 30–40 seconds) seem to run up to five times, and afterwards they show up in `queue.deadLetters()` with `deadReason: 'lease_expired'` and `lastError: 'lease expired'`, even though every run logged a successful finish. Each finished run sends the customer a "your video is ready" webhook, so some customers got five of them, and the dead-lettered videos stay "processing" in our UI until someone replays them by hand. Short jobs (thumbnails, previews) are fine.
>
> Timeline: we upgraded ferry from 1.5.2 to 1.6.0 on 20 October. The day before, we launched 4K uploads, so jobs also got longer that week. We're honestly not sure which change caused it.
>
> What we tried:
> - Checked that the handler doesn't throw. It doesn't; there are no `handler_errors` for these jobs.
> - Raised `FERRY_VISIBILITY_TIMEOUT` to `120s` in staging. Jobs under about two minutes then ran once, but a three-minute transcode still ran five times. Some 4K jobs take six minutes or more, and we don't want a lease that lasts many minutes, because a stuck lease would then hold up a job for that long.
> - Looked at the event loop. Transcoding runs in an `ffmpeg` child process, so the main thread should be mostly idle.
>
> We put together `examples/issue-412.js`, which reproduces it on a laptop with a simulated clock. Can the platform team take a look?

## Why it matters

Customers get repeated notifications and dead-lettered videos stay stuck, so support tickets are already coming in. Each repeated 4K transcode also takes CPU from other uploads. At least two other services (report generation and the mailer) are on ferry 1.6.0. The platform team owns ferry, so the fix should go into the library as a patch release rather than a workaround in `media-svc`. Crash and stall recovery must keep working: a job whose holder really stops heartbeating still has to be redelivered promptly.

## Your task

1. **Get it running.** The repository is ferry at the 1.6.0 tag, with no dependencies to install. Read the README and get a feel for the layout.
2. **Reproduce** the report.
3. **Investigate.** Write down the explanations you think are plausible and what observation would tell them apart before you change code. Ask the Staff Engineer for anything the reporter has (logs, metrics, staging notes).
4. **Fix** it in the library with a small, reviewable patch. Add or adjust tests where it helps.
5. **Verify.** Run the checks, and explain what your fix guarantees and what it doesn't.

## Commands

| Purpose | Command |
| --- | --- |
| Setup / sanity check | `node scripts/check-env.js` |
| Reproduce the report | `node examples/issue-412.js` (exits 1 while the problem is present; `FERRY_LOG_LEVEL=debug` shows the full timeline; `FERRY_*` env vars are honored) |
| Existing unit tests | `node --test test/unit/*.test.js` |
| Bug-specific checks | Run by the platform when you ask to check your fix. These checks are not in the workspace. |

You can edit any file in the workspace, add logging, and write your own scripts or tests.
