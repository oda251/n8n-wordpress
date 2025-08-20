# Architecture Overview

## Directory Structure

All application code is organized under the `app` directory. The directory structure follows a feature-first (domain-driven) approach: group files by feature, domain, or individual file as appropriate. This promotes modularity and scalability. Files that do not fit this structure may be placed flexibly where most appropriate.

## Entities

Entities contain minimal logic for Notion and WordPress. For Notion operations, use the official [`@notionhq/client`](https://www.npmjs.com/package/@notionhq/client) library. Entities should only define core data structures and basic transformations for each platform.

## API Endpoints

API endpoints are implemented in `app/src/routes/webhook.ts` using the Hono framework. All integrations are triggered via webhooks; there is no polling mechanism. This approach ensures efficient, event-driven processing.

<!-- Business logic section removed to avoid conflicting with feature/domain-based structure. -->

## HTTP Logic

Reusable HTTP logic, including all axios-based requests to WordPress and other services, should be organized according to the feature/domain structure. Use axios for WordPress integration to ensure consistency and maintainability.

## Key Files

- `app/index.ts`: Application entry point.
- `app/package.json`: Project dependencies and scripts.
- `app/tsconfig.json`: TypeScript configuration.
- `app/README.md`: Project documentation.

## Library Selection and Rationale

- **Hono** is used for routing and webhook endpoints, supporting efficient event-driven APIs.
- **axios** is used for HTTP requests, especially for WordPress integration, due to its reliability and ease of use.
- **@notionhq/client** is required for all Notion operations, ensuring compatibility and maintainability.

## Exclusions

There are no n8n features, polling mechanisms, or unused libraries present in this architecture.