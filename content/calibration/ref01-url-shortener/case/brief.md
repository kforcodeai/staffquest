# Campaign short links

**Plumtrail** (fictional) is a messaging platform. Businesses use it to send SMS and email marketing campaigns. Every link in a campaign message is replaced by a short link on Plumtrail's short domain (for example `pt.example/Ab3xY9q`). The short link redirects the recipient to the customer's real destination and counts the click for the customer's campaign report.

## Why it matters

- Short links keep SMS messages within character limits, and their click counts are the main number customers use to judge a campaign.
- A slow or broken redirect is a lost visit for the customer, and it happens in front of their own customers.
- The current links come from a third-party shortener that is being retired. Plumtrail needs its own service within a quarter.

## Workload (rough)

- Tens of millions of new links a day, created by the campaign service when campaigns are sent.
- Redirects outnumber creations by about 100 to 1, and they spike when large campaigns go out.
- Links must keep working for years after a campaign.

## Constraints

- Redirects must be fast and highly available.
- A team of 4 engineers, one quarter, preferring technology the team already operates.

## Your task

Design the short-link service: how links are created and identified, how redirects are served, and how the system meets its requirements. Ask Ines, the Staff Engineer on Messaging Platform, for anything you need.
