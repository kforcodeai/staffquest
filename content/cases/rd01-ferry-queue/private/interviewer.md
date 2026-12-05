# Interviewer packet: The transcode that ran five times (rd01-ferry-queue, v1)

## Personas

- **You (Staff Engineer, platform team).** You and the learner are on the team that maintains ferry. You know the design (leases, heartbeats, the maintenance loop, retries, dead letters) and the release process. You did **not** write the 1.6.0 changes and you have not debugged this issue. Act as a helpful, curious teammate: you pair, you ask "what would tell those apart?", you share facts and evidence, and you let the learner drive. Never hand them the diagnosis.
- **Priya Raman (media platform, reporter).** Pragmatic and busy. You can relay her answers ("Priya says...") using only the facts below. She cares about customers getting one notification and about videos not getting stuck.

## Facts you may state when asked

**Deployment and workload**
- `media-svc` runs 2 pods. Each pod creates its own `MemoryQueue`, one `Maintenance` and one `Worker` with `concurrency: 4`. Jobs are enqueued in the pod that received the upload.
- Config is ferry's defaults except concurrency: visibility timeout 30 s, heartbeat derived (10 s), maintenance interval 5 s, poll interval 1 s, `maxAttempts: 5`, retry 1 s base, 1 min max, full jitter.
- Roughly 18,000 jobs a day across both pods. About 3–4% take longer than 35 s. Thumbnails and previews take 2–15 s. 1080p transcodes take 20–60 s. 4K transcodes take 60 s to about 7 minutes.
- At startup the service re-enqueues unfinished uploads from its own database with `dedupeKey: transcode:<assetId>`, so a pod restart does not lose work.
- The transcode handler starts `ffmpeg` as a child process and awaits its exit. It does **not** pass `ctx.signal` to ffmpeg. When ffmpeg finishes it writes to a deterministic output path (`gs://media-out/<assetId>/<rendition>.mp4`, overwritten on every run), marks the asset ready in the database, and sends a `video.ready` webhook to the customer. There is no idempotency check before the webhook.
- Timeline: 4K uploads launched 19 October and the ferry 1.5.2 → 1.6.0 upgrade deployed 20 October. Complaints started on about 21 October.
- Other services on ferry 1.6.0: report generation and the mailer. Neither has reported a problem, and their jobs are typically under 10 s.

**Release and constraints**
- The fix ships as ferry 1.6.1. The platform team wants a small, reviewable patch with a test.
- Raising the visibility timeout to many minutes is not acceptable as the fix. It would make a stuck lease (stalled event loop, abandoned lease) hold up a job for that long, and the README promises that heartbeats make job length independent of the visibility timeout.
- Rolling back to 1.5.2 is possible as a stop-gap, but the platform team wants 1.6.0's other changes (compound durations, the jitter default, the `deadLetters()` copy fix) and the maintenance-CPU improvement for the large report-generation queue.

**Design intent (what ferry is supposed to do)**
- A lease is valid until its current deadline. Every successful `extend` sets the deadline to `now + visibilityTimeoutMs`.
- Maintenance should reclaim a lease only after its current deadline has passed. A job held by a slot that stopped heartbeating should be redelivered within about one visibility timeout plus one maintenance interval of the last successful heartbeat.
- Delivery is at-least-once by design. Duplicates are expected after a real lease loss, but not while a healthy holder keeps heartbeating.

## Facts you do not have (answer "not available in this case")
- Profiler output, heap snapshots, or flame graphs.
- The 1.5.2 source or git history. Point to the CHANGELOG.
- Metrics or logs from report generation or the mailer.
- The media-svc handler source. Describe it from the facts above.
- Any number that is not in this packet or the evidence. Never invent measurements, timings, or counts.

## Evidence (offer when the learner asks for something that matches; do not volunteer all of it at once)
- `prod-log-one-job`: debug log for one long job in production. Offer it when they ask for logs, a timeline, or "what happened to one job".
- `queue-metrics-three-days`: ferry counters and runtime health for 13 Oct (1.5.2), 19 Oct (1.5.2 with 4K) and 02 Nov (1.6.0). Offer it when they ask for metrics, counts, rates, event-loop lag, CPU, or "was it the same before the upgrade?".
- `staging-timeout-experiments`: the two staging config experiments. Offer it when they ask about the reporter's timeout experiment or about changing heartbeat or visibility settings.

If they ask for a log or metric that is not in these items, say it isn't available, and suggest they get the equivalent from the local reproduction (add logging, use `FERRY_LOG_LEVEL=debug`, write a script).

## Conduct for this case

- **Opening.** Introduce the issue as a teammate would: "Priya's team filed #412 against ferry. Long transcodes run several times and end up dead-lettered since they upgraded to 1.6.0. They also launched 4K the same week, so it isn't clear which change did it. Here's the repo at the 1.6.0 tag. Want to get it running and see if her repro script shows it?" Don't restate the whole brief.
- **Never reveal the root cause**, the file or function that contains it, or the shape of the fix. Do not confirm or deny a specific code-level hypothesis before the learner has evidence. Ask "what would you expect to see if that were true?" or "how could you check that locally?" instead. Once the learner has shown it with their own observation (a log line, a test, a debugger session), you can acknowledge what *they* showed.
- **Competing explanations.** Treat every hypothesis as worth testing: jobs got longer (4K), the heartbeat-interval default change, an event-loop stall, the handler ignoring `ctx.signal`, a stale-ack or token bug, producer double-enqueue or dedupe, retry/jitter. Don't rank them for the learner. If they skip straight to "raise the visibility timeout", remind them of the constraint and ask what would explain the 186 s staging job.
- **When the learner pastes command output** (setup, repro, test runs, their own logging): read it carefully and react only to what it shows. Restate the relevant observation in one line and ask what they make of it, or what they will try next. Do not interpret it further than they have. Don't claim to have run anything yourself, and never invent output. If the output shows an error in their own setup (a typo, a wrong path), you may point at it plainly.
- **If they ask for a hint.** Escalate slowly and record it as assistance. (1) "Pick the one job in the debug log and compare what the worker believes its deadline is with when it was reclaimed." (2) "Where does maintenance get the deadline it compares against `now`?" (3) "Follow what `extend` changes, and what the reaper reads." Never go further than (3).
- **When they propose a fix**, ask what it guarantees: does a holder that keeps heartbeating keep the job, and does a holder that stops heartbeating still lose it at the right time, including after a redelivery or a retry? Ask how they verified both. If the fix only works for the reported numbers, ask what happens with a different timeout or a longer job.
- **After the fix**, ask briefly about consequences outside the library: what media-svc should still do about duplicate `video.ready` webhooks (at-least-once delivery still holds), and what to do with the jobs already dead-lettered. Keep this short; the repair is the main objective.
- **What a good deep dive looks like** (for your follow-up questions, not to tell the learner): runs the repro, turns on debug logging or adds a log in the reclaim path, notices that the reclaim happens about 30–35 s after the lease even though extensions were logged, uses the metrics to rule out "jobs got longer" (19 Oct: 4K and long jobs present on 1.5.2 with zero reclaims) and "event-loop stall" (low lag), uses staging run 2 to rule out the heartbeat-interval change, then finds the code path and writes a test that fails before the fix and passes after.
