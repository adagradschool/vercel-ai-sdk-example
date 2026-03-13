# Vercel AI SDK OTLP Example

This repo walks you through the process of adding OTLP tracing to an existing Vercel AI SDK app and exporting those spans to PromptLayer.

The "before" example is a normal AI SDK workflow with tools.

The "after" example adds:

- OpenTelemetry SDK bootstrap with an OTLP HTTP exporter pointed at `https://api.promptlayer.com/v1/traces`
- `experimental_telemetry` on AI SDK calls so the SDK emits `gen_ai.*` span attributes
- PromptLayer resource attributes (`promptlayer.telemetry.source`)

## Files

- `src/before.ts`: baseline AI SDK app
- `src/after.ts`: same app with OTLP tracing enabled
- `src/otel.ts`: reusable OpenTelemetry setup

## Environment

Set these variables before running either example:

```bash
cp .env.example .env
```

- `OPENAI_API_KEY`
- `PROMPTLAYER_API_KEY` (`after` only)

## Run

```bash
npm run before
npm run after
```

To compare the two examples directly:

```bash
git diff --no-index src/before.ts src/after.ts
```

## Trace in PromptLayer

![Trace spans in PromptLayer](trace.png)

## What Changes (step by step)

If you already have an AI SDK app, here is exactly what you need to add:

### Step 1 — Install OpenTelemetry dependencies

```bash
npm install @opentelemetry/sdk-node \
  @opentelemetry/exporter-trace-otlp-http \
  @opentelemetry/resources
```

### Step 2 — Create an OpenTelemetry setup module (`src/otel.ts`)

Initialize the `NodeSDK` with an OTLP exporter pointed at PromptLayer and the required resource attributes:

```ts
import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
const sdk = new NodeSDK({
  serviceName: "your-app-name",
  resource: resourceFromAttributes({
    "promptlayer.telemetry.source": "vercel-ai-sdk",        // ← required
    "promptlayer.telemetry.source_version": "6.0.116",      // ← recommended
  }),
  traceExporter: new OTLPTraceExporter({
    url: "https://api.promptlayer.com/v1/traces",
    headers: { "X-API-Key": process.env.PROMPTLAYER_API_KEY },
  }),
});
```

> **`promptlayer.telemetry.source`** is how PromptLayer identifies the integration that generated the trace. Set this to `"vercel-ai-sdk"` so spans are parsed correctly.

### Step 3 — Start OpenTelemetry before any AI SDK calls

```ts
await sdk.start();
```

### Step 4 — Add `experimental_telemetry` to each AI SDK call

Pass `experimental_telemetry` so the SDK emits `gen_ai.*` span attributes:

```ts
const { text } = await generateText({
  model: openai("gpt-4.1-nano"),
  // ... your existing config ...
  experimental_telemetry: {
    isEnabled: true,
    recordInputs: true,
    recordOutputs: true,
    functionId: "travel-planner",
  },
});
```

### Step 5 — Shut down the SDK on exit

Flush remaining spans before the process exits:

```ts
await sdk.shutdown();
```
