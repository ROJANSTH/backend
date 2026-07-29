import assert from "node:assert/strict";
import { test } from "@jest/globals";
import type { Request, Response } from "express";
import { UserController } from "../../../src/modules/user/controller/user.controller";
import { UserService } from "../../../src/modules/user/service/user.service";
import { testUser } from "../../mocks/user.mock";

function responseMock() {
    const state = { status: 0, body: undefined as unknown };
    const response = {
        status(code: number) {
            state.status = code;
            return response;
        },
        json(body: unknown) {
            state.body = body;
            return response;
        },
    } as unknown as Response;
    return { response, state };
}

test("register controller returns 201 for a new user", async () => {
    const original = UserService.register;
    UserService.register = async () => ({
        token: "test-token",
        user: {
            id: "user-id",
            name: testUser.name,
            email: testUser.email,
            profileImage: null,
            role: "user",
            status: "active",
            createdAt: new Date(),
        },
    });
    const { response, state } = responseMock();

    try {
        await UserController.register(
            { body: testUser } as Request,
            response
        );
        assert.equal(state.status, 201);
        assert.equal((state.body as { success: boolean }).success, true);
    } finally {
        UserService.register = original;
    }
});

test("login controller maps invalid credentials to 401", async () => {
    const original = UserService.login;
    UserService.login = async () => {
        throw new Error("INVALID_CREDENTIALS");
    };
    const { response, state } = responseMock();

    try {
        await UserController.login(
            { body: { email: testUser.email, password: "bad" } } as Request,
            response
        );
        assert.equal(state.status, 401);
        assert.equal((state.body as { success: boolean }).success, false);
    } finally {
        UserService.login = original;
    }
});
