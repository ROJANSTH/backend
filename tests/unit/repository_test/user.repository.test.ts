import assert from "node:assert/strict";
import { afterAll as after, beforeAll as before, beforeEach, test } from "@jest/globals";
import { User } from "../../../src/modules/user/schema/user.schema";
import { testUser } from "../../mocks/user.mock";
import {
    clearTestDatabase,
    connectTestDatabase,
    disconnectTestDatabase,
} from "../../setup";

before(connectTestDatabase);
beforeEach(clearTestDatabase);
after(disconnectTestDatabase);

test("user persistence normalizes email and applies defaults", async () => {
    const user = await User.create({
        ...testUser,
        email: "HOSTEL.USER@EXAMPLE.COM",
    });
    assert.equal(user.email, "hostel.user@example.com");
    assert.equal(user.role, "user");
    assert.equal(user.status, "active");
});

test("user persistence enforces unique email addresses", async () => {
    await User.create(testUser);
    await assert.rejects(() => User.create(testUser));
});
