import { connectDatabase } from "../src/config/db.config";
import { Hostel } from "../src/modules/hostel/schema/hostel.schema";
import { starterHostels } from "../src/modules/hostel/data/starter-hostels";

async function seedHostels() {
    await connectDatabase();
    for (const [index, hostel] of starterHostels.entries()) {
        const roomTypes = index % 3 === 0 ? ["mixed-dorm", "private"] : index % 3 === 1 ? ["mixed-dorm", "female-dorm"] : ["mixed-dorm", "male-dorm"];
        await Hostel.updateOne(
            { name: hostel.name, city: hostel.city },
            { $set: { ...hostel, roomTypes, genderPolicy: index === 2 ? "female-only" : "mixed", moderationStatus: "approved" } },
            { upsert: true }
        );
    }
    console.log(`${starterHostels.length} hostel listings are ready.`);
    process.exit(0);
}

seedHostels().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
