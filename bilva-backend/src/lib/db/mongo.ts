import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

let connecting: Promise<typeof mongoose> | null = null;

export const connectMongo = async (): Promise<typeof mongoose> => {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (connecting) return connecting;

  mongoose.set("strictQuery", true);

  connecting = mongoose.connect(env.MONGO_URI, {
    dbName: env.MONGO_DB,
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 25,
    minPoolSize: 2,
  });

  mongoose.connection.on("error", (err) => logger.error("mongo error", { err: err.message }));
  mongoose.connection.on("disconnected", () => logger.warn("mongo disconnected"));
  mongoose.connection.on("connected", () => logger.info("mongo connected"));

  await connecting;
  connecting = null;
  return mongoose;
};

export const disconnectMongo = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export const mongoHealth = async (): Promise<boolean> => {
  try {
    if (mongoose.connection.readyState !== 1) return false;
    await mongoose.connection.db?.admin().ping();
    return true;
  } catch {
    return false;
  }
};
