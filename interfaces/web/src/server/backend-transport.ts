import { BackendApiError } from "./backend-client.js";

export class BackendTransport {
  private readonly baseUrl: string;

  constructor(baseUrl: string, private readonly serviceToken: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  async request(path: string, body: unknown, method = "POST"): Promise<Response> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "x-service-token": this.serviceToken,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(75_000),
    });
    if (!response.ok) throw await this.error(response);
    return response;
  }

  private async error(response: Response): Promise<BackendApiError> {
    const payload = await response.json().catch(() => ({})) as { error?: string };
    return new BackendApiError(response.status, payload.error ?? `backend_${response.status}`);
  }
}
