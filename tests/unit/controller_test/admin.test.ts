import { afterEach, describe, expect, jest, test } from "@jest/globals";
import type { Request, Response } from "express";
import { AdminUserController } from "../../../src/modules/admin/user/controller/user.controller";
import { AdminUserService } from "../../../src/modules/admin/user/service/user.service";
import { logAdminAction } from "../../../src/modules/admin/audit/audit.schema";

jest.mock("../../../src/modules/admin/audit/audit.schema", () => ({
    logAdminAction: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
}));

type ResponseBody = {
    status: number;
    success: boolean;
    message: string;
    data: unknown;
};

function responseMock() {
    const state = { status: 0, body: undefined as unknown as ResponseBody };
    const response = {
        status(code: number) {
            state.status = code;
            return response;
        },
        json(body: ResponseBody) {
            state.body = body;
            return response;
        },
    } as unknown as Response;
    return { response, state };
}

const adminUser = {
    id: "user-1",
    name: "Admin User",
    email: "admin@example.com",
    role: "admin",
    status: "active",
};

afterEach(() => {
    jest.restoreAllMocks();
});

describe("AdminUserController", () => {
    test("list applies safe defaults and returns pagination metadata", async () => {
        const meta = { page: 1, limit: 10, total: 1, totalPages: 1 };
        const list = jest.spyOn(AdminUserService, "list").mockResolvedValue({
            data: [adminUser],
            meta,
        } as never);
        const { response, state } = responseMock();

        await AdminUserController.list({ query: {} } as Request, response);

        expect(list).toHaveBeenCalledWith(1, 10, undefined, undefined, undefined);
        expect(state.status).toBe(200);
        expect(state.body).toMatchObject({
            success: true,
            message: "Users retrieved successfully",
            data: [adminUser],
            meta,
        });
    });

    test("list clamps page and limit and forwards filters", async () => {
        const list = jest.spyOn(AdminUserService, "list").mockResolvedValue({
            data: [],
            meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
        } as never);
        const { response } = responseMock();
        const request = {
            query: { page: "-5", limit: "500", search: "sam", role: "owner", status: "active" },
        } as unknown as Request;

        await AdminUserController.list(request, response);

        expect(list).toHaveBeenCalledWith(1, 100, "sam", "owner", "active");
    });

    test("list maps service failures to 500", async () => {
        jest.spyOn(AdminUserService, "list").mockRejectedValue(new Error("database"));
        const { response, state } = responseMock();

        await AdminUserController.list({ query: {} } as Request, response);

        expect(state.status).toBe(500);
        expect(state.body.message).toBe("Failed to retrieve users");
    });

    test("getById returns a user", async () => {
        jest.spyOn(AdminUserService, "getById").mockResolvedValue(adminUser as never);
        const { response, state } = responseMock();

        await AdminUserController.getById(
            { params: { id: "user-1" } } as Request<{ id: string }>,
            response
        );

        expect(state.status).toBe(200);
        expect(state.body.data).toEqual(adminUser);
    });

    test("getById returns 404 when the user does not exist", async () => {
        jest.spyOn(AdminUserService, "getById").mockRejectedValue(new Error("USER_NOT_FOUND"));
        const { response, state } = responseMock();

        await AdminUserController.getById(
            { params: { id: "missing" } } as Request<{ id: string }>,
            response
        );

        expect(state.status).toBe(404);
        expect(state.body.message).toBe("User not found");
    });

    test("create rejects invalid input before calling the service", async () => {
        const create = jest.spyOn(AdminUserService, "create");
        const { response, state } = responseMock();

        await AdminUserController.create(
            { body: { name: "", email: "invalid", password: "123" } } as Request,
            response
        );

        expect(state.status).toBe(400);
        expect(state.body.success).toBe(false);
        expect(create).not.toHaveBeenCalled();
    });

    test("create returns 201 and records an audit action", async () => {
        jest.spyOn(AdminUserService, "create").mockResolvedValue(adminUser as never);
        const { response, state } = responseMock();
        const request = {
            body: {
                name: "Admin User",
                email: "admin@example.com",
                password: "Password123!",
                role: "admin",
            },
            userId: "acting-admin",
        } as Request;

        await AdminUserController.create(request, response);

        expect(state.status).toBe(201);
        expect(state.body.data).toEqual(adminUser);
        expect(logAdminAction).toHaveBeenCalledWith(
            "acting-admin",
            "user.create",
            "user",
            "user-1",
            { role: "admin" }
        );
    });

    test("create maps duplicate emails to 409", async () => {
        jest.spyOn(AdminUserService, "create").mockRejectedValue(new Error("EMAIL_EXISTS"));
        const { response, state } = responseMock();

        await AdminUserController.create({
            body: {
                name: "Admin User",
                email: "admin@example.com",
                password: "Password123!",
            },
        } as Request, response);

        expect(state.status).toBe(409);
        expect(state.body.message).toContain("already exists");
    });

    test("update does not expose a replacement password in the audit log", async () => {
        jest.spyOn(AdminUserService, "update").mockResolvedValue(adminUser as never);
        const { response, state } = responseMock();
        const request = {
            params: { id: "user-1" },
            body: { name: "Updated Admin", password: "NewPassword123!" },
            userId: "acting-admin",
        } as unknown as Request<{ id: string }>;

        await AdminUserController.update(request, response);

        expect(state.status).toBe(200);
        expect(logAdminAction).toHaveBeenCalledWith(
            "acting-admin",
            "user.update",
            "user",
            "user-1",
            { name: "Updated Admin", passwordReset: true }
        );
    });

    test.each([
        ["USER_NOT_FOUND", 404, "User not found"],
        ["EMAIL_EXISTS", 409, "An account with this email already exists"],
        ["SELF_ADMIN_CHANGE", 409, "You cannot remove your own administrator access"],
        ["LAST_ADMIN", 409, "The last active administrator cannot be demoted or suspended"],
    ])("update maps %s to %i", async (code, expectedStatus, expectedMessage) => {
        jest.spyOn(AdminUserService, "update").mockRejectedValue(new Error(code));
        const { response, state } = responseMock();

        await AdminUserController.update({
            params: { id: "user-1" },
            body: { status: "suspended" },
            userId: "acting-admin",
        } as unknown as Request<{ id: string }>, response);

        expect(state.status).toBe(expectedStatus);
        expect(state.body.message).toBe(expectedMessage);
    });

    test("delete suspends a user and records the action", async () => {
        const remove = jest.spyOn(AdminUserService, "delete").mockResolvedValue(undefined);
        const { response, state } = responseMock();

        await AdminUserController.delete({
            params: { id: "user-1" },
            userId: "acting-admin",
        } as unknown as Request<{ id: string }>, response);

        expect(remove).toHaveBeenCalledWith("user-1", "acting-admin");
        expect(state.status).toBe(200);
        expect(state.body.data).toBeNull();
        expect(logAdminAction).toHaveBeenCalledWith(
            "acting-admin",
            "user.suspend",
            "user",
            "user-1"
        );
    });

    test.each([
        ["USER_NOT_FOUND", 404, "User not found"],
        ["SELF_DELETE", 409, "You cannot suspend your own account"],
        ["LAST_ADMIN", 409, "The last active administrator cannot be suspended"],
    ])("delete maps %s to %i", async (code, expectedStatus, expectedMessage) => {
        jest.spyOn(AdminUserService, "delete").mockRejectedValue(new Error(code));
        const { response, state } = responseMock();

        await AdminUserController.delete({
            params: { id: "user-1" },
            userId: "acting-admin",
        } as unknown as Request<{ id: string }>, response);

        expect(state.status).toBe(expectedStatus);
        expect(state.body.message).toBe(expectedMessage);
    });
});
