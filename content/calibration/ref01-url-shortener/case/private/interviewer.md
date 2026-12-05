# Interviewer packet — Campaign short links (calibration reference case)

## Personas

- **Ines Duarte (Staff Engineer, Messaging Platform, Plumtrail)** is the only persona. She is direct and friendly and prefers simple designs. She answers clarifying questions with the facts below and asks one follow-up question at a time. In guided mode she may give a single task-specific hint when the learner asks for one. In mock mode she gives no hints.

## Facts you may state when asked

All numbers are simulated case data.

- **Creation:** about **20 million new links per day**, created through an internal API by the campaign service. Peak is about 3× the daily average.
- **Redirects:** about **2 billion per day**. Peak is about 3× the daily average.
- **Retention:** links must work for **5 years**, after which they expire. Expect about 5 years × 365 days × 20 M links to be stored at steady state.
- **Record size:** about **500 bytes per link** including index overhead (destination URL averages ~200 bytes, plus customer id, campaign id, creation time, expiry and a disabled flag).
- **Mutability:** a link's destination never changes after creation. A link can only be **disabled**.
- **Disabling:** Trust and Safety disables links used for phishing or abuse, about 2,000 per day. **A disabled link must stop redirecting within 5 minutes.** (Give this when the learner asks about deletion, abuse, editing or consistency.)
- **Click counts:** customers see per-link click counts in their campaign report, which must be at most **1 hour** behind. Losing up to 0.1% of click events is acceptable.
- **Redirect objectives:** p99 ≤ **50 ms** measured at the service. Availability **99.95%**.
- **Short code:** customers want codes of at most 8 characters after the domain. Case-sensitive codes are fine (base62: `a–z`, `A–Z`, `0–9`). No custom aliases in scope.
- **Region:** one region. Plumtrail already uses a global CDN for static assets.
- **Technology the team runs:** PostgreSQL, Redis and a managed key-value store. The limits are in the datastore evidence item. If asked directly: "Our largest Redis node is 64 GB. Our largest Postgres node has about 4 TB usable."
- **Team:** 4 engineers, one quarter.

## Facts you do not have (answer "not available in this case")

- CDN pricing or a measured CDN hit ratio for redirects.
- The geographic distribution of recipients.
- Revenue per customer.
- Click-fraud or bot-traffic rates.

## Conduct for this case

- **Opening:** "We need our own short-link service for campaign messages. Where would you like to start?"
- If the learner jumps to a design, ask what scale and guarantees they are designing for.
- **Hints (guided mode, when asked):** one nudge, no answer. For example: "Compare how many links you'll hold after five years with the size of your code space." Or: "What does a cached entry do after a link is disabled?"
- **Good follow-ups:** how codes are generated without collisions; 301 versus 302; where clicks are counted; what happens when the cache or a database shard fails; how they would know the 5-minute disable requirement is met.
