import dotenv from "dotenv";

import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";

dotenv.config({ override: true });

const serviceName = "vercel-ai-sdk-travel-planner";
const promptLayerEndpoint = process.env.PROMPTLAYER_URL || "https://api.promptlayer.com/v1/traces";
const sdkName = "vercel-ai-sdk";
const sdkVersion = "6.0.116";

let sdk: NodeSDK | undefined;
let started = false;

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export const aiTelemetry = {
  isEnabled: true,
  recordInputs: true,
  recordOutputs: true,
  functionId: "travel-planner",
  metadata: {
    demo: "vercel-ai-sdk-otlp",
  },
} as const;

export async function startOtel(): Promise<void> {
  if (started) {
    return;
  }

  sdk = new NodeSDK({
    serviceName,
    resource: resourceFromAttributes({
      "promptlayer.telemetry.source": sdkName,
      "promptlayer.telemetry.source_version": sdkVersion,
    }),
    traceExporter: new OTLPTraceExporter({
      url: promptLayerEndpoint,
      headers: {
        "X-API-Key": requiredEnv("PROMPTLAYER_API_KEY"),
      },
    }),
    instrumentations: [getNodeAutoInstrumentations()],
  });

  await sdk.start();
  started = true;
}

export async function shutdownOtel(): Promise<void> {
  if (!started || !sdk) {
    return;
  }

  await sdk.shutdown();
  started = false;
  sdk = undefined;
}
