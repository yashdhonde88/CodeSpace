import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach } from 'vitest';
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
    process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/codespace_test';
beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
});
beforeEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
        await collections[key].deleteMany({});
    }
});
afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});
