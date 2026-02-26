const must = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`missing required env: ${name}`);
  }
  return value;
};

const intEnv = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`invalid integer env ${name}: ${raw}`);
  }
  return parsed;
};

export const env = {
  apiPort: intEnv("API_PORT", 18081),
  apiBaseUrl: process.env.API_BASE_URL ?? "http://127.0.0.1:18081",
  databaseUrl: must("DATABASE_URL"),
  systemDatabaseUrl: must("DBOS_SYSTEM_DATABASE_URL"),
  s3: {
    endpoint: must("SEAWEED_S3_ENDPOINT"),
    accessKeyId: must("SEAWEED_S3_ACCESS_KEY"),
    secretAccessKey: must("SEAWEED_S3_SECRET_KEY"),
    bucket: must("SEAWEED_BUCKET"),
  },
};
