import type {
  MemoryCategory,
  MemoryItem,
  MemoryStatus,
  WebIdentity,
} from "./backend-client.js";
import { memoryItemSchema, memoryStatusSchema } from "./backend-schemas.js";
import type { BackendTransport } from "./backend-transport.js";

export async function memoryStatus(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<MemoryStatus> {
  const response = await transport.request("/v1/internal/memory/status", { identity });
  return memoryStatusSchema.parse(await response.json());
}

export async function enableMemory(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<void> {
  await transport.request("/v1/internal/memory/enable", { identity });
}

export async function disableMemory(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<void> {
  await transport.request("/v1/internal/memory/disable", { identity });
}

export async function createMemoryItem(
  transport: BackendTransport,
  identity: WebIdentity,
  input: { category: MemoryCategory; content: string },
): Promise<MemoryItem> {
  const response = await transport.request("/v1/internal/memory/items", {
    identity,
    category: input.category,
    content: input.content,
  });
  return memoryItemSchema.parse(await response.json());
}

export async function updateMemoryItem(
  transport: BackendTransport,
  identity: WebIdentity,
  id: string,
  input: { category: MemoryCategory; content: string },
): Promise<MemoryItem> {
  const response = await transport.request(`/v1/internal/memory/items/${id}`, {
    identity,
    category: input.category,
    content: input.content,
  }, "PATCH");
  return memoryItemSchema.parse(await response.json());
}

export async function deleteMemoryItem(
  transport: BackendTransport,
  identity: WebIdentity,
  id: string,
): Promise<void> {
  await transport.request(`/v1/internal/memory/items/${id}`, { identity }, "DELETE");
}

export async function clearMemory(
  transport: BackendTransport,
  identity: WebIdentity,
): Promise<void> {
  await transport.request("/v1/internal/memory", { identity }, "DELETE");
}
