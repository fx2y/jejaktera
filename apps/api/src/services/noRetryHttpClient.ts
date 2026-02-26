export interface HttpClient {
  getJson<T>(url: string): Promise<T>;
}

export class NoRetryHttpClient implements HttpClient {
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async getJson<T>(url: string): Promise<T> {
    const response = await this.fetchImpl(url, {
      method: "GET",
      redirect: "follow",
    });

    if (!response.ok) {
      throw new Error(`http ${response.status} for ${url}`);
    }

    return (await response.json()) as T;
  }
}
