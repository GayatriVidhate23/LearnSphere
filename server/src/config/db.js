import mongoose from "mongoose";

const MAX_CONNECT_RETRIES = 3;
const RETRY_DELAY_BASE_MS = 1500;

let listenersRegistered = false;

const isNonRetryableConnectionError = (error) => {
  const message = error?.message || "";
  return (
    error?.name === "MongoParseError" ||
    error?.code === 18 ||
    /authentication failed/i.test(message) ||
    /bad auth/i.test(message) ||
    /Invalid scheme/i.test(message)
  );
};

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
  });

  mongoose.connection.on("disconnected", () => {
    if (process.env.NODE_ENV !== "test") {
      console.warn("MongoDB disconnected.");
    }
  });

  mongoose.connection.on("reconnected", () => {
    console.log("MongoDB reconnected successfully.");
  });
};

const buildConnectOptions = () => {
  const options = {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  };

  if (process.env.MONGODB_DB_NAME && process.env.MONGODB_DB_NAME.trim()) {
    options.dbName = process.env.MONGODB_DB_NAME.trim();
  }

  return options;
};

const hasExplicitDbInUri = (uri) => {
  try {
    const withoutScheme = uri.replace(/^mongodb(?:\+srv)?:\/\//i, "");
    const afterHost = withoutScheme.split("@").pop() || "";
    const pathPart = afterHost.split("?")[0] || "";
    const slashIndex = pathPart.indexOf("/");
    return slashIndex !== -1 && pathPart.slice(slashIndex + 1).trim().length > 0;
  } catch {
    return false;
  }
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.trim()) {
    throw new Error("MONGODB_URI is not configured");
  }

  if (
    !process.env.MONGODB_DB_NAME?.trim() &&
    !hasExplicitDbInUri(uri.trim())
  ) {
    console.warn(
      "Warning: MONGODB_URI does not specify a database name and MONGODB_DB_NAME is unset. Set MONGODB_DB_NAME=learnsphere or include /learnsphere in MONGODB_URI."
    );
  }

  registerConnectionListeners();
  const options = buildConnectOptions();

  for (let attempt = 1; attempt <= MAX_CONNECT_RETRIES; attempt += 1) {
    try {
      await mongoose.connect(uri.trim(), options);
      console.log(
        `MongoDB connected successfully (database: ${mongoose.connection.name})`
      );
      return mongoose.connection;
    } catch (error) {
      const nonRetryable = isNonRetryableConnectionError(error);
      const isLastAttempt = attempt === MAX_CONNECT_RETRIES || nonRetryable;

      console.error(
        `MongoDB connection attempt ${attempt}/${MAX_CONNECT_RETRIES} failed: ${error.message}`
      );

      if (isLastAttempt) {
        console.error(
          "Troubleshooting: verify MONGODB_URI credentials (URL-encode special password characters), confirm database user permissions, and allow your IP in MongoDB Atlas Network Access."
        );
        throw error;
      }

      const delayMs = RETRY_DELAY_BASE_MS * attempt;
      await wait(delayMs);
    }
  }

  return mongoose.connection;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export default connectDB;
