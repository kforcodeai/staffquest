# Knowledge-base renewal

*CedarDesk campaign, episode 1. CedarDesk, Kestrel Mobility and every person, number and message in this case are fictional; all data is simulated case data.*

## The situation

CedarDesk sells customer-support software. Its **AI Answers** feature answers questions from a customer's own help-center articles and cites the article it used. It runs in two places:

- the **help widget** on a customer's website, answering end customers directly, and
- **agent assist** inside the CedarDesk inbox, suggesting a sourced answer to the support agent handling a ticket.

**Kestrel Mobility** makes e-bikes and, since 27 October, sells **Care+**, an extended service plan. Kestrel has 45 support agents on CedarDesk and pays **$36,000 a year** for the AI Answers add-on. On Friday 6 November, Kestrel's VP of Customer Experience, Dana Okafor, wrote to CedarDesk:

> Over the last two or three weeks our agents have stopped trusting the AI answers. Three examples from this week alone: it told a customer Care+ costs $9.99 a month (it's $12.99). It told someone they could pay for Care+ with PayPal (we don't take PayPal). And it gave a 30-day return window to a customer who bought during our holiday period. Every one of those answers cited one of our own articles, so it looked authoritative.
>
> We'll decide at our renewal meeting on **Monday 16 November** whether to keep the AI add-on. Before then I want to understand what's wrong and see that it's getting better.

It is **Monday 9 November**. You are the engineer the team has asked to own this.

## Workload

| | Kestrel | All CedarDesk tenants |
|---|---|---|
| Tenants with AI Answers | 1 | 140 |
| Answers served | ≈ 3,000 / day (≈ 2,200 widget, ≈ 800 agent assist) | ≈ 40,000 / day |
| Published help-center articles | 1,240 | ≈ 412,000 |

All tenants share the same answer service, ingestion pipeline and search infrastructure.

## Constraints

- **Latency:** the answer service objective is **p95 ≤ 4.0 s** end to end. Kestrel's p95 is currently about 3.1 s.
- **Operating budget:** AI Answers has an inference budget of **$6,500 / month** across all tenants; current spend is about **$4,850 / month**.
- **Team capacity:** **one engineer-week (40 engineer-hours)**, Monday 9 – Friday 13 November. In budgeted challenge mode, 16 of those hours are your investigation allowance; the remainder is for building, checking and demonstrating whatever you choose.
- **Reversibility:** changes must be reversible and must not put the other 139 tenants at risk.
- Kestrel's content team will keep editing their help center during the week; CedarDesk can't ask them to stop.

## What each stakeholder needs

- **Maya (Product Manager):** Kestrel to keep the add-on, and a story for Dana that is honest and shows visible progress.
- **Arjun (Engineering Manager):** an improvement that fits the week, can be rolled back, and doesn't leave the team with an expensive component to run for every tenant.
- **Leena (Customer Support Lead):** answers her agents can trust — the cited article should actually say what the answer says — and an honest "I couldn't find that" when the help center has no answer.

## What you are asked to do

1. Decide what "the answers are good enough" should mean for Kestrel, in terms you could check.
2. Investigate what is going wrong, choosing your evidence deliberately.
3. Choose an intervention for this week, with its cost, risks and how it would be rolled back.
4. Say how you will show — by the renewal meeting — whether it worked, and what would make you revisit the decision.
