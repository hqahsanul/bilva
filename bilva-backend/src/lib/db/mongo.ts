import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

let connecting: Promise<typeof mongoose> | null = null;

export const connectMongo = async (): Promise<typeof mongoose> => {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (connecting) return connecting;

  mongoose.set("strictQuery", true);
  mongoose.set("transactionAsyncLocalStorage", true);

  connecting = mongoose.connect(env.MONGO_URI, {
    dbName: env.MONGO_DB,
    ...(/^mongodb:\/\/(?:[^@]+@)?(?:localhost|127\.0\.0\.1):8270\//.test(env.MONGO_URI)
      ? { directConnection: true }
      : {}),
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 25,
    minPoolSize: 2,
  });

  mongoose.connection.on("error", (err) => logger.error("mongo error", { err: err.message }));
  mongoose.connection.on("disconnected", () => logger.warn("mongo disconnected"));
  mongoose.connection.on("connected", () => logger.info("mongo connected"));

  try {
    await connecting;
    const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== "isdbgrid") {
      await mongoose.disconnect();
      throw Error(
        "Commerce writes require MongoDB transactions. Start the Compose replica set or connect to a replica set.",
      );
    }
  } finally {
    connecting = null;
  }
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
