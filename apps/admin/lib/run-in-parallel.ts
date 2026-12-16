/**
 * Run a task for every item, at most `limit` at once. After a failure no new task starts; the ones
 * under way finish, then the first error is thrown.
 */
export async function runInParallel<T>(items: readonly T[], limit: number, task: (item: T) => Promise<unknown>): Promise<void> {
  const queue = [...items];
  const errors: unknown[] = [];
  const worker = async () => {
    while (queue.length > 0 && errors.length === 0) {
      try {
        await task(queue.shift()!);
      } catch (error) {
        errors.push(error);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (errors.length > 0) throw errors[0];
}
