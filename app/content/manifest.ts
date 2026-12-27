// Ordered content inventory: routes, navigation, source provenance and checks.
export type DocumentEntry = {
  slug: string; path: string; file: string; title: string; group: string;
  description: string; sources: readonly string[]; endpoint?: string; redirectTo?: string;
};
export const backendRevision = "7becbbf61c6a57bf11eeb1dd19a83276a4972e06";
export const allDocuments: readonly DocumentEntry[] = [
  {
    "slug": "overview",
    "path": "docs",
    "file": "routes/docs/overview.tsx",
    "title": "Overview",
    "group": "Introduction",
    "description": "Use Lumen to process MP4 uploads, generate thumbnails, and create smaller renditions.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/workers/processor.ts",
      "src/workers/outbox-publisher.ts",
      "src/workers/queue.ts"
    ]
  },
  {
    "slug": "concepts",
    "path": "docs/introduction/core-concepts",
    "file": "routes/docs/concepts.tsx",
    "title": "Core concepts",
    "group": "Introduction",
    "description": "A project owns your assets and keys. Each asset has an upload state and separate processing results.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/plugins/authenticate.ts",
      "src/modules/auth/auth.service.ts",
      "migrations/001_initial_schema.sql"
    ]
  },
  {
    "slug": "architecture",
    "redirectTo": "docs/guides/processing",
    "path": "docs/introduction/architecture",
    "file": "routes/docs/architecture.tsx",
    "title": "System architecture",
    "group": "Introduction",
    "description": "The API stores the upload, PostgreSQL records the work, and background workers process the file.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/workers/processor.ts",
      "src/workers/outbox-publisher.ts",
      "src/workers/queue.ts",
      "src/workers/worker.ts",
      "compose.yaml"
    ]
  },
  {
    "slug": "prerequisites",
    "redirectTo": "docs/getting-started/installation",
    "path": "docs/getting-started/prerequisites",
    "file": "routes/docs/prerequisites.tsx",
    "title": "Prerequisites",
    "group": "Getting started",
    "description": "Install the tools you need to run Lumen and upload a test video locally.",
    "sources": [
      "AGENTS.md",
      "package.json",
      "compose.yaml",
      "src/config/storage.ts"
    ]
  },
  {
    "slug": "installation",
    "path": "docs/getting-started/installation",
    "file": "routes/docs/installation.tsx",
    "title": "Node.js quickstart",
    "group": "Getting started",
    "description": "Register, upload, and process your first MP4 with the Lumen Node.js SDK.",
    "sources": [
      "sdk/node/README.md",
      "sdk/node/examples/process-video.mjs",
      "sdk/node/examples/process-video.mts"
    ]
  },
  {
    "slug": "infrastructure",
    "redirectTo": "docs/getting-started/installation",
    "path": "docs/getting-started/infrastructure",
    "file": "routes/docs/infrastructure.tsx",
    "title": "Infrastructure and migrations",
    "group": "Getting started",
    "description": "Start PostgreSQL and Redis, then apply the migrations to your local database.",
    "sources": [
      "compose.yaml",
      "package.json",
      "src/database/migrate-status.ts",
      "migrations/001_initial_schema.sql",
      "migrations/002_add_transcoding_config.sql",
      "migrations/003_webhook_contract.sql",
      "migrations/004_webhook_encryption_key_metadata.sql"
    ]
  },
  {
    "slug": "running",
    "redirectTo": "docs/getting-started/installation",
    "path": "docs/getting-started/running",
    "file": "routes/docs/running.tsx",
    "title": "Running the API and workers",
    "group": "Getting started",
    "description": "Start the API, outbox publisher, and worker in separate terminals.",
    "sources": [
      "package.json",
      "src/server.ts",
      "src/workers/index.ts",
      "src/workers/worker.ts",
      "src/workers/outbox-publisher.ts"
    ]
  },
  {
    "slug": "credentials",
    "path": "docs/getting-started/credentials",
    "file": "routes/docs/credentials.tsx",
    "title": "Create a project and API key",
    "group": "Getting started",
    "description": "Create a Lumen project and issue a server-side project API key.",
    "sources": [
      "docs/developer-dashboard.md",
      "src/modules/browser/dashboard.route.ts"
    ]
  },
  {
    "slug": "first-upload",
    "path": "docs/getting-started/first-upload",
    "file": "routes/docs/first-upload.tsx",
    "title": "First registration and upload",
    "group": "Getting started",
    "description": "Upload an MP4 to your local API and save the generated JPEG thumbnail.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/plugins/authenticate.ts",
      "src/modules/auth/auth.service.ts",
      "src/config/storage.ts"
    ]
  },
  {
    "slug": "node-sdk",
    "path": "docs/sdk/node",
    "file": "routes/docs/node-sdk.tsx",
    "title": "Node.js SDK reference",
    "group": "SDK",
    "description": "Reference for the Lumen Node.js client, streaming methods, output polling, and error recovery.",
    "sources": ["sdk/node/src/index.ts", "sdk/node/src/types.ts", "docs/media-api.openapi.yaml"]
  },
  {
    "slug": "api-keys",
    "path": "docs/guides/api-key-authentication",
    "file": "routes/docs/api-keys.tsx",
    "title": "API-key authentication",
    "group": "Guides",
    "description": "Use a project API key from your server to register media and retrieve assets or outputs.",
    "sources": [
      "src/plugins/authenticate.ts",
      "src/modules/auth/auth.service.ts",
      "src/modules/media/media.route.ts"
    ]
  },
  {
    "slug": "registration",
    "path": "docs/guides/media-registration",
    "file": "routes/docs/registration.tsx",
    "title": "Media registration",
    "group": "Guides",
    "description": "Register the file to get its asset ID, upload URL, and upload token.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/config/storage.ts",
      "src/modules/media/media.test.ts"
    ]
  },
  {
    "slug": "upload-tokens",
    "path": "docs/guides/upload-token-authentication",
    "file": "routes/docs/upload-tokens.tsx",
    "title": "Upload-token authentication",
    "group": "Guides",
    "description": "An upload token authorizes one upload for the asset that issued it.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/shared/crypto.ts",
      "src/config/storage.ts"
    ]
  },
  {
    "slug": "uploads",
    "path": "docs/guides/streaming-mp4-uploads",
    "file": "routes/docs/uploads.tsx",
    "title": "Streaming MP4 uploads",
    "group": "Guides",
    "description": "Send the MP4 file as the request body with the same byte count you registered.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/modules/media/mp4-validator.ts",
      "src/config/storage.ts",
      "src/modules/media/media.test.ts"
    ]
  },
  {
    "slug": "processing",
    "path": "docs/guides/processing",
    "file": "routes/docs/processing.tsx",
    "title": "Processing lifecycle",
    "group": "Guides",
    "description": "An asset can be ready while its thumbnail or renditions are still processing.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/workers/processor.ts",
      "src/workers/outbox-publisher.ts",
      "src/workers/queue.ts",
      "migrations/001_initial_schema.sql"
    ]
  },
  {
    "slug": "metadata",
    "path": "docs/guides/metadata-extraction",
    "file": "routes/docs/metadata.tsx",
    "title": "Metadata extraction",
    "group": "Guides",
    "description": "The worker uses FFprobe to read the uploaded video and saves the results in PostgreSQL.",
    "sources": [
      "src/modules/media/ffprobe.service.ts",
      "src/modules/browser/browser-media.route.ts",
      "src/modules/browser/browser-media.service.ts",
      "src/workers/processor.ts",
      "src/modules/media/media.service.ts"
    ]
  },
  {
    "slug": "thumbnails",
    "path": "docs/guides/thumbnails",
    "file": "routes/docs/thumbnails.tsx",
    "title": "Thumbnail generation and retrieval",
    "group": "Guides",
    "description": "Check the asset for a ready thumbnail, then download the JPEG with your project key.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/modules/media/ffmpeg.service.ts",
      "src/modules/media/ffmpeg.service.test.ts",
      "src/workers/processor.ts"
    ]
  },
  {
    "slug": "errors",
    "path": "docs/guides/error-handling",
    "file": "routes/docs/errors.tsx",
    "title": "Error handling",
    "group": "Guides",
    "description": "Use the HTTP status and error code to decide whether to fix the request or check the asset.",
    "sources": [
      "src/app.ts",
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/plugins/authenticate.ts",
      "src/modules/auth/auth.service.ts"
    ]
  },
  {
    "slug": "troubleshooting",
    "path": "docs/guides/troubleshooting",
    "file": "routes/docs/troubleshooting.tsx",
    "title": "Troubleshooting",
    "group": "Guides",
    "description": "Use the symptom to decide which process or request to check first.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/workers/processor.ts",
      "src/workers/outbox-publisher.ts",
      "src/workers/queue.ts",
      "src/config/storage.ts",
      "src/modules/health/health.route.ts"
    ]
  },
  {
    "slug": "health",
    "path": "docs/api/health",
    "file": "routes/docs/health.tsx",
    "title": "GET health",
    "group": "API reference",
    "description": "GET /health reports application liveness without authenticating the caller.",
    "sources": [
      "src/modules/health/health.route.ts",
      "src/modules/health/health.test.ts",
      "src/app.ts"
    ],
    "endpoint": "GET /health"
  },
  {
    "slug": "ready",
    "path": "docs/api/ready",
    "file": "routes/docs/ready.tsx",
    "title": "GET ready",
    "group": "API reference",
    "description": "GET /ready checks whether a bounded PostgreSQL query succeeds.",
    "sources": [
      "src/modules/health/health.route.ts",
      "src/modules/health/health.test.ts",
      "src/app.ts"
    ],
    "endpoint": "GET /ready"
  },
  {
    "slug": "register-media",
    "path": "docs/api/register-media",
    "file": "routes/docs/register-media.tsx",
    "title": "POST media",
    "group": "API reference",
    "description": "POST /v1/media creates an asset and returns a single-use token and URL for uploading its MP4.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/plugins/authenticate.ts",
      "src/modules/auth/auth.service.ts",
      "src/config/storage.ts",
      "src/modules/media/media.test.ts",
      "src/app.ts"
    ],
    "endpoint": "POST /v1/media"
  },
  {
    "slug": "upload-media",
    "path": "docs/api/upload-media",
    "file": "routes/docs/upload-media.tsx",
    "title": "PUT media upload",
    "group": "API reference",
    "description": "PUT /v1/media/:id/upload ingests raw MP4 bytes using the issued upload token.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/config/storage.ts",
      "src/modules/media/mp4-validator.ts",
      "src/modules/media/media.test.ts",
      "src/app.ts"
    ],
    "endpoint": "PUT /v1/media/:id/upload"
  },
  {
    "slug": "get-media",
    "path": "docs/api/get-media",
    "file": "routes/docs/get-media.tsx",
    "title": "GET media",
    "group": "API reference",
    "description": "GET /v1/media/:id returns ingestion status and any thumbnail or rendition information.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/plugins/authenticate.ts",
      "src/modules/auth/auth.service.ts",
      "src/modules/media/media.test.ts",
      "src/modules/media/ffmpeg.service.test.ts"
    ],
    "endpoint": "GET /v1/media/:id"
  },
  {
    "slug": "get-thumbnail",
    "path": "docs/api/get-thumbnail",
    "file": "routes/docs/get-thumbnail.tsx",
    "title": "GET media thumbnail",
    "group": "API reference",
    "description": "GET /v1/media/:id/thumbnail streams the current JPEG to an authenticated project caller.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/plugins/authenticate.ts",
      "src/modules/auth/auth.service.ts",
      "src/modules/media/ffmpeg.service.test.ts"
    ],
    "endpoint": "GET /v1/media/:id/thumbnail"
  },
  {
    "slug": "get-rendition",
    "path": "docs/api/get-rendition",
    "file": "routes/docs/get-rendition.tsx",
    "title": "GET media rendition",
    "group": "API reference",
    "description": "GET /v1/media/:id/renditions/:profile downloads a completed MP4 rendition.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/transcoding-profiles.ts",
      "src/modules/media/rendition-http.test.ts"
    ],
    "endpoint": "GET /v1/media/:id/renditions/:profile"
  },
  {
    "slug": "status",
    "path": "docs/project/development-status",
    "file": "routes/docs/status.tsx",
    "title": "Playground setup",
    "group": "Guides",
    "description": "Connect the playground to your Lumen API and sign in to process an MP4.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "src/workers/processor.ts",
      "src/workers/outbox-publisher.ts",
      "src/workers/queue.ts",
      "src/shared/storage/local-storage.service.ts",
      "src/modules/browser/browser-media.route.ts",
      "docs/clerk-browser-integration.md",
      "docs/webhook-endpoint-management.md"
    ]
  },
  {
    "slug": "roadmap",
    "redirectTo": "docs",
    "path": "docs/project/roadmap",
    "file": "routes/docs/roadmap.tsx",
    "title": "Roadmap",
    "group": "Project",
    "description": "Planned work includes signed webhook delivery, byte-range downloads, and resumable uploads.",
    "sources": [
      "Readme.md",
      "src/workers/processor.ts",
      "migrations/001_initial_schema.sql"
    ]
  },
  {
    "slug": "contributing",
    "redirectTo": "docs/guides/troubleshooting",
    "path": "docs/project/contributing",
    "file": "routes/docs/contributing.tsx",
    "title": "Troubleshooting requests",
    "group": "Project",
    "description": "Collect the details needed to diagnose a failed upload or processing request.",
    "sources": [
      "AGENTS.md",
      "package.json",
      "src/test/db-guard.ts"
    ]
  },
  {
    "slug": "stack",
    "redirectTo": "docs/guides/processing",
    "path": "docs/project/technology-stack",
    "file": "routes/docs/stack.tsx",
    "title": "Technology stack",
    "group": "Project",
    "description": "Fastify accepts uploads, PostgreSQL tracks the work, and BullMQ delivers jobs to media workers.",
    "sources": [
      "package.json",
      "compose.yaml",
      "src/app.ts",
      "src/workers/processor.ts",
      "src/workers/outbox-publisher.ts",
      "src/workers/queue.ts"
    ]
  },
  {
    "slug": "limitations",
    "path": "docs/project/known-limitations",
    "file": "routes/docs/limitations.tsx",
    "title": "Known limitations",
    "group": "Project",
    "description": "Lumen stores files locally and requires authenticated requests to retrieve outputs.",
    "sources": [
      "src/modules/media/media.route.ts",
      "src/modules/media/media.service.ts",
      "src/modules/media/media.types.ts",
      "package.json",
      "Readme.md",
      "src/modules/health/health.route.ts"
    ]
  }
];
export const documents = allDocuments.filter(doc => !doc.redirectTo);
