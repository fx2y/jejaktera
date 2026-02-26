import { Pool } from "pg";
import { env } from "../config/env.js";

let appPool: Pool | undefined;
let systemPool: Pool | undefined;

export const getAppPool = (): Pool => {
  if (!appPool) {
    appPool = new Pool({ connectionString: env.databaseUrl });
  }
  return appPool;
};

export const getSystemPool = (): Pool => {
  if (!systemPool) {
    systemPool = new Pool({ connectionString: env.systemDatabaseUrl });
  }
  return systemPool;
};

export const closePools = async (): Promise<void> => {
  await Promise.all([appPool?.end(), systemPool?.end()]);
  appPool = undefined;
  systemPool = undefined;
};
