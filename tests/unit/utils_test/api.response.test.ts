import { describe, expect, jest, test } from "@jest/globals";
import type { Response } from "express";
import { ApiResponseHelper } from "../../../src/utils/apihelper.util";

function responseMock() {
    const json = jest.fn();
    const response = { status: jest.fn() } as unknown as Response;
    (response.status as jest.Mock).mockReturnValue({ json });
    return { response, status: response.status as jest.Mock, json };
}

describe("ApiResponseHelper response contract", () => {
    test("success uses the default 200 status and message", () => {
        const { response, status, json } = responseMock();

        ApiResponseHelper.success(response, { id: "1" });

        expect(status).toHaveBeenCalledWith(200);
        expect(json).toHaveBeenCalledWith({
            status: 200,
            success: true,
            message: "Success",
            data: { id: "1" },
            meta: undefined,
        });
    });

    test("success supports a 201 response and null data", () => {
        const { response, status, json } = responseMock();

        ApiResponseHelper.success(response, null, "Created", 201);

        expect(status).toHaveBeenCalledWith(201);
        expect(json).toHaveBeenCalledWith(expect.objectContaining({
            status: 201,
            success: true,
            message: "Created",
            data: null,
        }));
    });

    test("success preserves complete pagination metadata", () => {
        const { response, json } = responseMock();
        const meta = { page: 3, limit: 20, total: 45, totalPages: 3 };

        ApiResponseHelper.success(response, ["hostel"], "Hostels retrieved", 200, meta);

        expect(json).toHaveBeenCalledWith(expect.objectContaining({ meta }));
    });

    test("error uses the default 500 status and message", () => {
        const { response, status, json } = responseMock();

        ApiResponseHelper.error(response);

        expect(status).toHaveBeenCalledWith(500);
        expect(json).toHaveBeenCalledWith({
            status: 500,
            success: false,
            message: "Error",
            data: null,
        });
    });

    test("error emits a custom client-error response", () => {
        const { response, status, json } = responseMock();

        ApiResponseHelper.error(response, "Validation failed", 400);

        expect(status).toHaveBeenCalledWith(400);
        expect(json).toHaveBeenCalledWith({
            status: 400,
            success: false,
            message: "Validation failed",
            data: null,
        });
    });

    test("helpers return the value produced by Express json", () => {
        const { response, json } = responseMock();
        const returnedResponse = { sent: true } as unknown as Response;
        json.mockReturnValue(returnedResponse);

        const result = ApiResponseHelper.success(response, "payload");

        expect(result).toBe(returnedResponse);
    });
});
