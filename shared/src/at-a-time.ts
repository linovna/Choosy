/** Does the same thing for each, a few at once: the first ones start first. */
export async function atATime<T>(all: T[], most: number, act: (one: T) => Promise<void>) {
  const left = [...all];
  const go = async () => {
    for (let next = left.shift(); next !== undefined; next = left.shift()) await act(next);
  };
  await Promise.all(Array.from({ length: most }, go));
}

/** Of the imports of one person: the server answers at once for the albums it has, and asks Deezer for the others. */
export const IMPORTS_AT_ONCE = 3;
