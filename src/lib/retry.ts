/** Tries a job again when it fails, waiting a little longer each time. Useful on a weak mobile network, where one upload in ten drops. */
export async function retry<T>(job: () => Promise<T>, tries = 3, waitMs = 700): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await job();
    } catch (e) {
      last = e;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, waitMs * (i + 1)));
    }
  }
  throw last;
}
