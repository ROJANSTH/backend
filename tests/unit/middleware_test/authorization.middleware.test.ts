import { afterEach, expect, jest, test } from "@jest/globals";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { authorizeAdmin } from "../../../src/middleware/admin.middleware";
import { authenticate } from "../../../src/middleware/auth.middleware";
import { authorizeOwner } from "../../../src/middleware/owner.middleware";
import { env } from "../../../src/config/env.config";
import { User } from "../../../src/modules/user/schema/user.schema";

function createResponse() {
    const json = jest.fn();
    const status = jest.fn((_code: number) => ({ json }));
    return { response: { status } as unknown as Response, status, json };
}

function mockAuthenticatedLookup(value: unknown) {
    const select = jest.fn<() => Promise<unknown>>().mockResolvedValue(value);
    jest.spyOn(User, "findById").mockReturnValue({ select } as never);
}

function token(payload: object) {
    return jwt.sign(payload, env.jwtSecret, { expiresIn: "1h" });
}

afterEach(() => {
    jest.restoreAllMocks();
});

test("authentication rejects a request without an authorization header", async () => {
    const { response, status } = createResponse();
    await authenticate({ headers: {} } as Request, response, jest.fn());
    expect(status).toHaveBeenCalledWith(401);
});

test("authentication rejects a non-Bearer authorization scheme", async () => {
    const { response, json } = createResponse();
    await authenticate(
        { headers: { authorization: "Basic abc" } } as Request,
        response,
        jest.fn()
    );
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: "Authentication required" }));
});

test("authentication rejects an invalid JWT", async () => {
    const { response, json } = createResponse();
    await authenticate(
        { headers: { authorization: "Bearer invalid" } } as Request,
        response,
        jest.fn()
    );
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: "Invalid or expired token" }));
});

test("authentication rejects a token for a missing account", async () => {
    mockAuthenticatedLookup(null);
    const { response, json } = createResponse();
    await authenticate(
        { headers: { authorization: `Bearer ${token({ userId: "missing", email: "x@example.com" })}` } } as Request,
        response,
        jest.fn()
    );
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: "Account not found" }));
});

test("authentication rejects a suspended account", async () => {
    mockAuthenticatedLookup({ status: "suspended", role: "user", authVersion: 0 });
    const { response, status } = createResponse();
    await authenticate(
        { headers: { authorization: `Bearer ${token({ userId: "u1", email: "x@example.com", authVersion: 0 })}` } } as Request,
        response,
        jest.fn()
    );
    expect(status).toHaveBeenCalledWith(403);
});

test("authentication rejects a revoked token version", async () => {
    mockAuthenticatedLookup({ status: "active", role: "user", authVersion: 2 });
    const { response, json } = createResponse();
    await authenticate(
        { headers: { authorization: `Bearer ${token({ userId: "u1", email: "x@example.com", authVersion: 1 })}` } } as Request,
        response,
        jest.fn()
    );
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining("revoked") }));
});

test("authentication accepts a token without authVersion for a version-zero account", async () => {
    mockAuthenticatedLookup({ status: "active", role: "user", authVersion: 0 });
    const req = {
        headers: { authorization: `Bearer ${token({ userId: "u1", email: "x@example.com" })}` },
    } as Request;
    const next = jest.fn();
    await authenticate(req, createResponse().response, next);
    expect(next).toHaveBeenCalledTimes(1);
});

test("authentication attaches identity and role to the request", async () => {
    mockAuthenticatedLookup({ status: "active", role: "owner", authVersion: 3 });
    const req = {
        headers: { authorization: `Bearer ${token({ userId: "u2", email: "owner@example.com", authVersion: 3 })}` },
    } as Request;
    await authenticate(req, createResponse().response, jest.fn());
    expect(req).toEqual(expect.objectContaining({
        userId: "u2",
        userEmail: "owner@example.com",
        userRole: "owner",
    }));
});

test("authentication calls next exactly once on success", async () => {
    mockAuthenticatedLookup({ status: "active", role: "admin", authVersion: 0 });
    const next = jest.fn();
    await authenticate(
        { headers: { authorization: `Bearer ${token({ userId: "a1", email: "a@example.com" })}` } } as Request,
        createResponse().response,
        next
    );
    expect(next).toHaveBeenCalledTimes(1);
});

test("authentication maps lookup failures to invalid-token responses", async () => {
    const select = jest.fn<() => Promise<unknown>>().mockRejectedValue(new Error("database"));
    jest.spyOn(User, "findById").mockReturnValue({ select } as never);
    const { response, status } = createResponse();
    await authenticate(
        { headers: { authorization: `Bearer ${token({ userId: "u1", email: "x@example.com" })}` } } as Request,
        response,
        jest.fn()
    );
    expect(status).toHaveBeenCalledWith(401);
});

test("admin authorization returns 404 when the account is missing", async () => {
    jest.spyOn(User, "findById").mockResolvedValue(null);
    const { response, status } = createResponse();
    await authorizeAdmin({ userId: "missing" } as Request, response, jest.fn());
    expect(status).toHaveBeenCalledWith(404);
});

test("admin authorization rejects a standard user", async () => {
    jest.spyOn(User, "findById").mockResolvedValue({ role: "user" } as never);
    const { response, status } = createResponse();
    await authorizeAdmin({ userId: "u1" } as Request, response, jest.fn());
    expect(status).toHaveBeenCalledWith(403);
});

test("admin authorization rejects an owner", async () => {
    jest.spyOn(User, "findById").mockResolvedValue({ role: "owner" } as never);
    const { response, json } = createResponse();
    await authorizeAdmin({ userId: "o1" } as Request, response, jest.fn());
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: "Admin access only" }));
});

test("admin authorization allows an administrator", async () => {
    jest.spyOn(User, "findById").mockResolvedValue({ role: "admin" } as never);
    const next = jest.fn();
    await authorizeAdmin({ userId: "a1" } as Request, createResponse().response, next);
    expect(next).toHaveBeenCalledTimes(1);
});

test("admin authorization maps database errors to status 500", async () => {
    jest.spyOn(User, "findById").mockRejectedValue(new Error("database"));
    const { response, status } = createResponse();
    await authorizeAdmin({ userId: "a1" } as Request, response, jest.fn());
    expect(status).toHaveBeenCalledWith(500);
});

test("owner authorization returns 404 when the account is missing", async () => {
    jest.spyOn(User, "findById").mockResolvedValue(null);
    const { response, status } = createResponse();
    await authorizeOwner({ userId: "missing" } as Request, response, jest.fn());
    expect(status).toHaveBeenCalledWith(404);
});

test("owner authorization rejects a standard user", async () => {
    jest.spyOn(User, "findById").mockResolvedValue({ role: "user" } as never);
    const { response, status } = createResponse();
    await authorizeOwner({ userId: "u1" } as Request, response, jest.fn());
    expect(status).toHaveBeenCalledWith(403);
});

test("owner authorization allows an owner", async () => {
    jest.spyOn(User, "findById").mockResolvedValue({ role: "owner" } as never);
    const next = jest.fn();
    await authorizeOwner({ userId: "o1" } as Request, createResponse().response, next);
    expect(next).toHaveBeenCalledTimes(1);
});

test("owner authorization also allows an administrator", async () => {
    jest.spyOn(User, "findById").mockResolvedValue({ role: "admin" } as never);
    const next = jest.fn();
    await authorizeOwner({ userId: "a1" } as Request, createResponse().response, next);
    expect(next).toHaveBeenCalledTimes(1);
});

test("owner authorization propagates database lookup failures", async () => {
    jest.spyOn(User, "findById").mockRejectedValue(new Error("database"));
    await expect(
        authorizeOwner(
            { userId: "o1" } as Request,
            createResponse().response,
            jest.fn()
        )
    ).rejects.toThrow("database");
});
