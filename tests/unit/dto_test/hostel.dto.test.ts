import { expect, test } from "@jest/globals";
import {
    hostelInput,
    hostelUpdateInput,
} from "../../../src/modules/hostel/route/hostel.route";

const validHostel = {
    name: "Kathmandu Student Hostel",
    city: "Kathmandu",
    address: "Thamel Marg, Kathmandu",
    description: "A safe and affordable hostel near the city centre.",
    pricePerNight: 1200,
    totalBeds: 20,
    availableBeds: 8,
    roomTypes: ["mixed-dorm"],
    genderPolicy: "mixed",
    amenities: ["WiFi", "Locker"],
    images: ["/hostels/example.png"],
    featured: false,
    active: true,
};

test("hostel input accepts a complete valid property", () => {
    expect(hostelInput.safeParse(validHostel).success).toBe(true);
});

test("hostel input coerces numeric price and capacity fields", () => {
    const result = hostelInput.parse({
        ...validHostel,
        pricePerNight: "1500",
        totalBeds: "12",
        availableBeds: "4",
    });
    expect(result).toEqual(expect.objectContaining({
        pricePerNight: 1500,
        totalBeds: 12,
        availableBeds: 4,
    }));
});

test("hostel input applies collection and boolean defaults", () => {
    const {
        roomTypes: _roomTypes,
        genderPolicy: _genderPolicy,
        amenities: _amenities,
        images: _images,
        featured: _featured,
        active: _active,
        ...required
    } = validHostel;
    const result = hostelInput.parse(required);
    expect(result).toEqual(expect.objectContaining({
        roomTypes: ["mixed-dorm"],
        genderPolicy: "mixed",
        amenities: [],
        images: [],
        featured: false,
        active: true,
    }));
});

test("hostel input trims textual fields and array values", () => {
    const result = hostelInput.parse({
        ...validHostel,
        name: "  Test Hostel  ",
        amenities: ["  WiFi  "],
    });
    expect(result.name).toBe("Test Hostel");
    expect(result.amenities).toEqual(["WiFi"]);
});

test("hostel input rejects a name shorter than two characters", () => {
    expect(hostelInput.safeParse({ ...validHostel, name: "A" }).success).toBe(false);
});

test("hostel input rejects a name longer than one hundred characters", () => {
    expect(hostelInput.safeParse({ ...validHostel, name: "H".repeat(101) }).success).toBe(false);
});

test("hostel input rejects a city shorter than two characters", () => {
    expect(hostelInput.safeParse({ ...validHostel, city: "K" }).success).toBe(false);
});

test("hostel input rejects an address shorter than five characters", () => {
    expect(hostelInput.safeParse({ ...validHostel, address: "Road" }).success).toBe(false);
});

test("hostel input rejects a description shorter than twenty characters", () => {
    expect(hostelInput.safeParse({ ...validHostel, description: "Too short" }).success).toBe(false);
});

test("hostel input rejects a negative nightly price", () => {
    expect(hostelInput.safeParse({ ...validHostel, pricePerNight: -1 }).success).toBe(false);
});

test("hostel input rejects zero total beds", () => {
    expect(hostelInput.safeParse({ ...validHostel, totalBeds: 0 }).success).toBe(false);
});

test("hostel input rejects fractional total beds", () => {
    expect(hostelInput.safeParse({ ...validHostel, totalBeds: 5.5 }).success).toBe(false);
});

test("hostel input rejects negative available beds", () => {
    expect(hostelInput.safeParse({ ...validHostel, availableBeds: -1 }).success).toBe(false);
});

test("hostel input rejects available beds above total capacity", () => {
    const result = hostelInput.safeParse({
        ...validHostel,
        totalBeds: 5,
        availableBeds: 6,
    });
    expect(result.success).toBe(false);
});

test("hostel input rejects an unsupported room type", () => {
    expect(hostelInput.safeParse({ ...validHostel, roomTypes: ["suite"] }).success).toBe(false);
});

test("hostel input rejects an unsupported gender policy", () => {
    expect(hostelInput.safeParse({ ...validHostel, genderPolicy: "couples-only" }).success).toBe(false);
});

test("hostel input rejects an empty amenity value", () => {
    expect(hostelInput.safeParse({ ...validHostel, amenities: [""] }).success).toBe(false);
});

test("hostel input rejects an empty image value", () => {
    expect(hostelInput.safeParse({ ...validHostel, images: ["  "] }).success).toBe(false);
});

test("hostel update accepts an empty partial payload", () => {
    expect(hostelUpdateInput.safeParse({}).success).toBe(true);
});

test("hostel update rejects inconsistent supplied capacities", () => {
    expect(
        hostelUpdateInput.safeParse({ totalBeds: 3, availableBeds: 4 }).success
    ).toBe(false);
});
