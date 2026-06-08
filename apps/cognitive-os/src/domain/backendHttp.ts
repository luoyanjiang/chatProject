export const readJson = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    let errorMessage: string | undefined;

    try {
      const payload = (await response.clone().json()) as { error?: unknown };
      errorMessage = typeof payload.error === 'string' ? payload.error : undefined;
    } catch {
      errorMessage = undefined;
    }

    throw new Error(errorMessage ?? `Cognitive OS backend request failed with HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
};

export const writeJson = (body: unknown): RequestInit => ({
  headers: {
    'content-type': 'application/json',
  },
  body: JSON.stringify(body),
});
