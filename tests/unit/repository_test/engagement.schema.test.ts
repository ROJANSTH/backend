import { expect, test } from "@jest/globals";
import { Types } from "mongoose";
import {
    Booking,
    Review,
    SavedHostel,
} from "../../../src/modules/hostel/schema/engagement.schema";

const userId = new Types.ObjectId();
const hostelId = new Types.ObjectId();

const validBooking = {
    user: userId,
    hostel: hostelId,
    checkIn: new Date("2030-01-10"),
    checkOut: new Date("2030-01-12"),
    guests: 2,
    totalPrice: 2400,
};

test("booking schema accepts a complete valid booking", () => {
    expect(new Booking(validBooking).validateSync()).toBeUndefined();
});

test("booking schema applies cash and unpaid payment defaults", () => {
    const booking = new Booking(validBooking);
    expect(booking.paymentMethod).toBe("cash");
    expect(booking.paymentStatus).toBe("unpaid");
});

test("booking schema applies confirmed status by default", () => {
    expect(new Booking(validBooking).status).toBe("confirmed");
});

test("booking schema requires a user reference", () => {
    const { user: _user, ...booking } = validBooking;
    expect(new Booking(booking).validateSync()?.errors.user).toBeDefined();
});

test("booking schema requires a hostel reference", () => {
    const { hostel: _hostel, ...booking } = validBooking;
    expect(new Booking(booking).validateSync()?.errors.hostel).toBeDefined();
});

test("booking schema requires a check-in date", () => {
    const { checkIn: _checkIn, ...booking } = validBooking;
    expect(new Booking(booking).validateSync()?.errors.checkIn).toBeDefined();
});

test("booking schema requires a check-out date", () => {
    const { checkOut: _checkOut, ...booking } = validBooking;
    expect(new Booking(booking).validateSync()?.errors.checkOut).toBeDefined();
});

test("booking schema rejects zero guests", () => {
    expect(new Booking({ ...validBooking, guests: 0 }).validateSync()?.errors.guests).toBeDefined();
});

test("booking schema rejects a negative total price", () => {
    expect(new Booking({ ...validBooking, totalPrice: -1 }).validateSync()?.errors.totalPrice).toBeDefined();
});

test("booking schema rejects an unsupported payment method", () => {
    expect(
        new Booking({ ...validBooking, paymentMethod: "card" }).validateSync()?.errors.paymentMethod
    ).toBeDefined();
});

test("booking schema rejects an unsupported payment status", () => {
    expect(
        new Booking({ ...validBooking, paymentStatus: "failed" }).validateSync()?.errors.paymentStatus
    ).toBeDefined();
});

test("booking schema rejects an unsupported booking status", () => {
    expect(
        new Booking({ ...validBooking, status: "expired" }).validateSync()?.errors.status
    ).toBeDefined();
});

test("booking schema rejects a negative recorded payment amount", () => {
    expect(
        new Booking({ ...validBooking, paymentAmount: -10 }).validateSync()?.errors.paymentAmount
    ).toBeDefined();
});

test("booking schema trims transaction identifiers", () => {
    expect(new Booking({ ...validBooking, transactionId: "  TX-100  " }).transactionId).toBe("TX-100");
});

test("saved-hostel schema accepts valid user and hostel references", () => {
    expect(new SavedHostel({ user: userId, hostel: hostelId }).validateSync()).toBeUndefined();
});

test("saved-hostel schema requires a user reference", () => {
    expect(new SavedHostel({ hostel: hostelId }).validateSync()?.errors.user).toBeDefined();
});

test("saved-hostel schema requires a hostel reference", () => {
    expect(new SavedHostel({ user: userId }).validateSync()?.errors.hostel).toBeDefined();
});

test("review schema accepts a valid rating and comment", () => {
    const review = new Review({
        user: userId,
        hostel: hostelId,
        rating: 5,
        comment: "  Excellent stay  ",
    });
    expect(review.validateSync()).toBeUndefined();
    expect(review.comment).toBe("Excellent stay");
});

test("review schema rejects ratings below one", () => {
    const review = new Review({ user: userId, hostel: hostelId, rating: 0, comment: "Poor" });
    expect(review.validateSync()?.errors.rating).toBeDefined();
});

test("review schema rejects ratings above five", () => {
    const review = new Review({ user: userId, hostel: hostelId, rating: 6, comment: "Great" });
    expect(review.validateSync()?.errors.rating).toBeDefined();
});
