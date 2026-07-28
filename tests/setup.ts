import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import mongoose from "mongoose";
import { app } from "../src/app";

const TEST_DATABASE_NAME = "hostel_finder_test";
const TEST_DATABASE_URI =
    process.env.TEST_MONGODB_URI ||
    `mongodb://127.0.0.1:27017/${TEST_DATABASE_NAME}`;

export async function connectTestDatabase(): Promise<void> {
    const databaseName = new URL(TEST_DATABASE_URI).pathname.slice(1);
    if (!databaseName.toLowerCase().includes("test")) {
        throw new Error(
            `Refusing to run tests against non-test database "${databaseName}"`
        );
    }

    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(TEST_DATABASE_URI);
    }
}

export async function clearTestDatabase(): Promise<void> {
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDatabase(): Promise<void> {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
}

export function startTestServer(): {
    server: Server;
    baseUrl: string;
} {
    const server = app.listen(0);
    const { port } = server.address() as AddressInfo;
    return { server, baseUrl: `http://127.0.0.1:${port}` };
}

export async function apiRequest<T>(
    baseUrl: string,
    path: string,
    options: RequestInit = {}
): Promise<{ response: Response; body: T }> {
    const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
        },
    });
    return { response, body: (await response.json()) as T };
}
