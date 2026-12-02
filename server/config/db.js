import mongoose from 'mongoose';

let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB Disconnected]: Attempting to reconnect...');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[MongoDB Reconnected]: Connection restored.');
  });

  mongoose.connection.on('error', (err) => {
    console.error(`[MongoDB Error]: ${err.message}`);
  });
};

const connectDB = async () => {
  attachConnectionListeners();

  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`[MongoDB Connected]: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`[MongoDB Connection Error]: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
