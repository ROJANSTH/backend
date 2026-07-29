export const testHostel = {
    name: "Kathmandu Test Hostel",
    city: "Kathmandu",
    address: "Thamel Marg, Kathmandu",
    description: "A comfortable hostel fixture created only for automated tests.",
    pricePerNight: 1200,
    totalBeds: 12,
    availableBeds: 10,
    roomTypes: ["mixed-dorm"] as Array<
        "mixed-dorm" | "female-dorm" | "male-dorm" | "private"
    >,
    genderPolicy: "mixed" as "mixed" | "female-only" | "male-only",
    amenities: ["WiFi", "Locker"],
    images: ["/hostels/test-hostel.png"],
    active: true,
    moderationStatus: "approved" as "pending" | "approved" | "rejected",
};
