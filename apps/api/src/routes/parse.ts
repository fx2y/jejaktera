import { HttpError } from "./httpError.js";

type ParseSuccess<T> = {
  success: true;
  data: T;
};

type ParseFailure = {
  success: false;
};

type ParseSchema<T> = {
  safeParse: (value: unknown) => ParseSuccess<T> | ParseFailure;
};

export const parseOrThrow = <T>(schema: ParseSchema<T>, value: unknown, message: string): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new HttpError(400, message);
  }
  return parsed.data;
};
