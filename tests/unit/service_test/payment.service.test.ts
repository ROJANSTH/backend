import assert from "node:assert/strict";
import { afterAll as after, beforeAll as before, beforeEach, test } from "@jest/globals";
import { Types } from "mongoose";
import { KhaltiService } from "../../../src/modules/payment/service/khalti.service";
import {
    clearTestDatabase,
    connectTestDatabase,
    disconnectTestDatabase,
} from "../../setup";

before(connectTestDatabase);
beforeEach(clearTestDatabase);
after(disconnectTestDatabase);

test("payment service rejects an unknown booking", async () => {
    await assert.rejects(
        () =>
            KhaltiService.initiate(
                new Types.ObjectId().toString(),
                new Types.ObjectId().toString()
            ),
        /BOOKING_NOT_FOUND/
    );
});
