/** Making a map takes a second or two. The players' requests get their turn in between. */
export const letOthersWork = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
