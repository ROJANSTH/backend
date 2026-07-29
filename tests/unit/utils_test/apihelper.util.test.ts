import { expect, jest, test } from "@jest/globals";
import type { Response } from "express";
import { ApiResponseHelper } from "../../../src/utils/apihelper.util";

function createResponse() {
    const json = jest.fn();
    const status = jest.fn((_code: number) => ({ json }));
    return { response: { status } as unknown as Response, status, json };
}

test("success helper emits the requested status and response envelope", () => {
    const { response, status, json } = createResponse();
    ApiResponseHelper.success(response, { id: 1 }, "Created", 201);
    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalledWith({
        status: 201,
        success: true,
        message: "Created",
        data: { id: 1 },
        meta: undefined,
    });
});

test("success helper includes pagination metadata", () => {
    const { response, json } = createResponse();
    const meta = { page: 2, limit: 10, total: 25, totalPages: 3 };
    ApiResponseHelper.success(response, ["item"], "Success", 200, meta);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ meta }));
});

test("error helper uses a null payload and error envelope", () => {
    const { response, status, json } = createResponse();
    ApiResponseHelper.error(response, "Not found", 404);
    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
        status: 404,
        success: false,
        message: "Not found",
        data: null,
    });
});
