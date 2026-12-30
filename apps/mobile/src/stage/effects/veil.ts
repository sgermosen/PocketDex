/**
 * How thick the Mist hangs in front of somebody, 0-1, when so much of it is left. In front of a face it parts sooner than the grey leaves its colours and the clouds
 * leave its feet: "How does it feel?" is asked with 0.62 of the Mist, and nobody can tell the feeling of a cloud.
 */
export const veilOf = (mist: number): number => mist ** 1.8;
