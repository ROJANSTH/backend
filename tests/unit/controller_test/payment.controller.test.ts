import assert from "node:assert/strict";
import { test } from "@jest/globals";
import type { Request, Response } from "express";
import { KhaltiController } from "../../../src/modules/payment/controller/khalti.controller";
import { KhaltiService } from "../../../src/modules/payment/service/khalti.service";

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

test("payment controller rejects a missing Khalti reference", async () => {
    const { response, state } = responseMock();
    await KhaltiController.verify(
        { body: {}, params: { bookingId: "booking-id" } } as unknown as Request,
        response
    );
    assert.equal(state.status, 400);
});

test("payment controller maps a missing booking to 404", async () => {
    const original = KhaltiService.initiate;
    KhaltiService.initiate = async () => {
        throw new Error("BOOKING_NOT_FOUND");
    };
    const { response, state } = responseMock();

    try {
        await KhaltiController.initiate(
            {
                params: { bookingId: "booking-id" },
                userId: "user-id",
            } as unknown as Request,
            response
        );
        assert.equal(state.status, 404);
    } finally {
        KhaltiService.initiate = original;
    }
});
