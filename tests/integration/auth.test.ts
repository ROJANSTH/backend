import assert from "node:assert/strict";
import { afterAll as after, beforeAll as before, beforeEach, test } from "@jest/globals";
import {
    apiRequest,
    clearTestDatabase,
    connectTestDatabase,
    disconnectTestDatabase,
    startTestServer,
} from "../setup";
import { testUser } from "../mocks/user.mock";

type ApiBody<T> = {
    success: boolean;
    message: string;
    data: T;
};

let baseUrl: string;
let closeServer: () => Promise<void>;

before(async () => {
    await connectTestDatabase();
    const { server, baseUrl: url } = startTestServer();
    baseUrl = url;
    closeServer = () =>
        new Promise((resolve, reject) =>
            server.close((error) => (error ? reject(error) : resolve()))
        );
});

beforeEach(clearTestDatabase);

after(async () => {
    await closeServer();
    await disconnectTestDatabase();
});

test("registers, logs in, and authenticates a Hostel Finder user", async () => {
    const registration = await apiRequest<
        ApiBody<{ token: string; user: { email: string } }>
    >(baseUrl, "/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify(testUser),
    });

    assert.equal(registration.response.status, 201);
    assert.equal(registration.body.success, true);
    assert.equal(registration.body.data.user.email, testUser.email);

    const login = await apiRequest<ApiBody<{ token: string }>>(
        baseUrl,
        "/api/v1/auth/login",
        {
            method: "POST",
            body: JSON.stringify({
                email: testUser.email,
                password: testUser.password,
            }),
        }
    );
    assert.equal(login.response.status, 200);
    assert.ok(login.body.data.token);

    const profile = await apiRequest<ApiBody<{ email: string }>>(
        baseUrl,
        "/api/v1/auth/whoami",
        { headers: { Authorization: `Bearer ${login.body.data.token}` } }
    );
    assert.equal(profile.response.status, 200);
    assert.equal(profile.body.data.email, testUser.email);
});

test("rejects duplicate registration and invalid credentials", async () => {
    const options = { method: "POST", body: JSON.stringify(testUser) };
    await apiRequest(baseUrl, "/api/v1/auth/register", options);

    const duplicate = await apiRequest<ApiBody<null>>(
        baseUrl,
        "/api/v1/auth/register",
        options
    );
    assert.equal(duplicate.response.status, 409);

    const login = await apiRequest<ApiBody<null>>(
        baseUrl,
        "/api/v1/auth/login",
        {
            method: "POST",
            body: JSON.stringify({
                email: testUser.email,
                password: "wrong-password",
            }),
        }
    );
    assert.equal(login.response.status, 401);
});
