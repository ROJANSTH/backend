import { expect, jest, test } from "@jest/globals";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { validate } from "../../../src/middleware/validate.middleware";

function createResponse() {
    const json = jest.fn();
    const status = jest.fn((_code: number) => ({ json }));
    return { response: { status } as unknown as Response, status, json };
}

const schema = z.object({
    email: z.string().trim().toLowerCase().email("Invalid email"),
    age: z.number().int().positive("Age must be positive"),
});

test("validation calls next for a valid request body", () => {
    const req = { body: { email: "user@example.com", age: 20 } } as Request;
    const { response } = createResponse();
    const next = jest.fn() as NextFunction;
    validate(schema)(req, response, next);
    expect(next).toHaveBeenCalledTimes(1);
});

test("validation replaces the body with normalized data", () => {
    const req = { body: { email: "  USER@EXAMPLE.COM ", age: 20 } } as Request;
    const { response } = createResponse();
    validate(schema)(req, response, jest.fn());
    expect(req.body.email).toBe("user@example.com");
});

test("validation returns status 400 for invalid data", () => {
    const req = { body: { email: "invalid", age: 20 } } as Request;
    const { response, status } = createResponse();
    validate(schema)(req, response, jest.fn());
    expect(status).toHaveBeenCalledWith(400);
});

test("validation combines multiple issue messages and does not call next", () => {
    const req = { body: { email: "invalid", age: -1 } } as Request;
    const { response, json } = createResponse();
    const next = jest.fn();
    validate(schema)(req, response, next);
    expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
            success: false,
            message: "Invalid email, Age must be positive",
        })
    );
    expect(next).not.toHaveBeenCalled();
});
