export const serialize = (value: unknown): string => JSON.stringify(value);

export const deserialize = <T>(value: string): T => JSON.parse(value) as T;
