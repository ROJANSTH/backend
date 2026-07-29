import assert from "node:assert/strict";
import { afterAll as after, beforeAll as before, beforeEach, test } from "@jest/globals";
import { Hostel } from "../../../src/modules/hostel/schema/hostel.schema";
import { testHostel } from "../../mocks/hostel.mock";
import {
    clearTestDatabase,
    connectTestDatabase,
    disconnectTestDatabase,
} from "../../setup";

before(connectTestDatabase);
beforeEach(clearTestDatabase);
after(disconnectTestDatabase);

test("hostel persistence stores valid availability and moderation data", async () => {
    const hostel = await Hostel.create(testHostel);
    assert.equal(hostel.city, "Kathmandu");
    assert.equal(hostel.availableBeds, 10);
    assert.equal(hostel.moderationStatus, "approved");
});

test("hostel persistence rejects a negative nightly price", async () => {
    await assert.rejects(() =>
        Hostel.create({ ...testHostel, pricePerNight: -1 })
    );
});
