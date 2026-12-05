# Tenant rate limits for a public API

**Vellumark** (fictional) sells document generation and e-signature software to businesses. Most customers integrate through Vellumark's public REST API: their systems create documents, render them to PDF, send them for signature and poll for status. Around 12,000 customer organizations (tenants) use the API on three plans — Free, Growth and Enterprise.

## Why limits matter

- **Tenants are promised a rate.** Each plan publishes a sustained request rate (Free 10 requests/second, Growth 100 requests/second, Enterprise per contract). Enterprise contracts quote their limit, and customers build their integrations around it. A tenant that stays under its limit expects not to be rejected.
- **Tenants share the platform.** All tenants share the gateways and the backend services behind them. Last month one tenant's integration misbehaved and degraded the API for every tenant for 38 minutes. The gateway already has a rate limiter, and it did not stop this.
- **Limits are part of the product.** The new Growth pricing and two pending Enterprise renewals depend on limits that are enforced predictably and explained clearly.

## Workload (rough)

- Roughly 60,000 requests/second at the daily peak and about 20,000 requests/second averaged over a day, across all tenants.
- Traffic is uneven. A few hundred Enterprise tenants send most of it, and some integrations are bursty.
- Requests enter through a horizontally scaled, autoscaled fleet of API gateway replicas behind a load balancer. The gateways authenticate the API key, identify the tenant and route to backend services.

## Constraints

- The API has a 99.9% monthly availability objective. The limiter is on the request path for every call, so it must add very little latency.
- The team prefers reusing infrastructure it already runs (the gateway fleet and a shared Redis cluster) over adopting a new product, unless there is a good reason.
- One team will build this over roughly a quarter and will operate it afterwards.

## Your task

Design how Vellumark's API enforces per-tenant rate limits. Cover what the limit means for a tenant, how it is enforced across the gateway fleet, and how the design behaves when parts of it fail. Ask about anything you need. Dana, the Staff Engineer on API Platform, has the details.
