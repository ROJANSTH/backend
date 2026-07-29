import assert from "node:assert/strict";
import { afterAll as after, beforeAll as before, beforeEach, test } from "@jest/globals";
import { Hostel } from "../../src/modules/hostel/schema/hostel.schema";
import { Booking, SavedHostel } from "../../src/modules/hostel/schema/engagement.schema";
import { testHostel } from "../mocks/hostel.mock";
import { testUser } from "../mocks/user.mock";
import {
    apiRequest,
    clearTestDatabase,
    connectTestDatabase,
    disconnectTestDatabase,
    startTestServer,
} from "../setup";

type ApiBody<T> = { success: boolean; data: T; message: string };

let baseUrl: string;
let closeServer: () => Promise<void>;

before(async () => {
    await connectTestDatabase();
    const { server, baseUrl: url } = startTestServer();
    baseUrl = url;
    closeServer = () =>
        new Promise((resolve, reject) =>
            server.close((error) => (error ? reject(error) : resolve()))
        );
});

beforeEach(clearTestDatabase);

after(async () => {
    await closeServer();
    await disconnectTestDatabase();
});

async function registerAndGetToken(): Promise<string> {
    const result = await apiRequest<ApiBody<{ token: string }>>(
        baseUrl,
        "/api/v1/auth/register",
        { method: "POST", body: JSON.stringify(testUser) }
    );
    return result.body.data.token;
}

test("lists and filters approved hostels", async () => {
    await Hostel.create([
        testHostel,
        { ...testHostel, name: "Pokhara Test Hostel", city: "Pokhara" },
    ]);

    const result = await apiRequest<ApiBody<Array<{ city: string }>>>(
        baseUrl,
        "/api/v1/hostels?city=Kathmandu"
    );

    assert.equal(result.response.status, 200);
    assert.equal(result.body.data.length, 1);
    assert.equal(result.body.data[0].city, "Kathmandu");
});

test("saves a hostel and creates a booking", async () => {
    const token = await registerAndGetToken();
    const hostel = await Hostel.create(testHostel);
    const headers = { Authorization: `Bearer ${token}` };

    const saved = await apiRequest<ApiBody<{ saved: boolean }>>(
        baseUrl,
        `/api/v1/hostels/${hostel._id}/save`,
        { method: "POST", headers }
    );
    assert.equal(saved.response.status, 201);
    assert.equal(saved.body.data.saved, true);

    const checkIn = new Date();
    checkIn.setUTCDate(checkIn.getUTCDate() + 2);
    const checkOut = new Date(checkIn);
    checkOut.setUTCDate(checkOut.getUTCDate() + 3);

    const booking = await apiRequest<ApiBody<{ totalPrice: number }>>(
        baseUrl,
        `/api/v1/hostels/${hostel._id}/bookings`,
        {
            method: "POST",
            headers,
            body: JSON.stringify({
                checkIn,
                checkOut,
                guests: 2,
                paymentMethod: "cash",
            }),
        }
    );

    assert.equal(booking.response.status, 201);
    assert.equal(booking.body.data.totalPrice, testHostel.pricePerNight * 3);
    assert.equal(await SavedHostel.countDocuments(), 1);
    assert.equal(await Booking.countDocuments(), 1);
});
