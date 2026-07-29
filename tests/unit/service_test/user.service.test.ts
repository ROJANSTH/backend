import assert from "node:assert/strict";
import { afterAll as after, beforeAll as before, beforeEach, test } from "@jest/globals";
import { UserService } from "../../../src/modules/user/service/user.service";
import { testUser } from "../../mocks/user.mock";
import {
    clearTestDatabase,
    connectTestDatabase,
    disconnectTestDatabase,
} from "../../setup";

before(connectTestDatabase);
beforeEach(clearTestDatabase);
after(disconnectTestDatabase);

test("user service registers and logs in a user", async () => {
    const registered = await UserService.register(testUser);
    assert.equal(registered.user.email, testUser.email);
    assert.ok(registered.token);

    const loggedIn = await UserService.login({
        email: testUser.email,
        password: testUser.password,
    });
    assert.equal(loggedIn.user.id, registered.user.id);
});

test("user service rejects duplicate email and wrong password", async () => {
    await UserService.register(testUser);
    await assert.rejects(
        () => UserService.register(testUser),
        /EMAIL_EXISTS/
    );
    await assert.rejects(
        () =>
            UserService.login({
                email: testUser.email,
                password: "incorrect-password",
            }),
        /INVALID_CREDENTIALS/
    );
});
