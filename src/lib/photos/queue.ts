// Starts at most concurrency tasks. An uncertain outcome stops new work, but
// already-started tasks settle before the caller may retry or finish the batch.
export async function runPhotoQueue<T>(items: readonly T[], work: (item: T) => Promise<boolean | void>, concurrency = 3): Promise<boolean> {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 3) throw new Error('Photo concurrency must be 1–3.');
  let cursor = 0;
  let paused = false;
  const outcomes = await Promise.allSettled(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (!paused && cursor < items.length) {
      const item = items[cursor++];
      try { if (await work(item) === false) paused = true; }
      catch (error) { paused = true; throw error; }
    }
  }));
  const rejected=outcomes.find((result)=>result.status==='rejected');
  if(rejected?.status==='rejected')throw rejected.reason;
  return !paused;
}
