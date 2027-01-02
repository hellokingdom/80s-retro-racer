/** Long jobs written as generators, yielding now and then, so they can be done all at once or a little each frame */

export function runNow<T>(job: Generator<void, T>): T {
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
  }
}

/** Does a job a little each frame: for as many ms as `turn` gives it (0: not yet). Null if `turn` stops it */
export function runInSlices<T>(job: Generator<void, T>, turn: () => number | 'stop'): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const slice = (): void => {
      try {
        const now = turn();
        if (now === 'stop') {
          resolve(null);
          return;
        }
        const end = performance.now() + now;
        while (performance.now() < end) {
          const step = job.next();
          if (step.done) {
            resolve(step.value);
            return;
          }
        }
        requestAnimationFrame(slice);
      } catch (error) {
        reject(error);
      }
    };
    requestAnimationFrame(slice);
  });
}
