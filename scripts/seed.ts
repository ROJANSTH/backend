import bcrypt from "bcryptjs";
import { connectDatabase } from "../src/config/db.config";
import { User } from "../src/modules/user/schema/user.schema";
import { Hostel } from "../src/modules/hostel/schema/hostel.schema";
import { starterHostels } from "../src/modules/hostel/data/starter-hostels";

async function seed() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password || password.length < 8) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (minimum 8 characters) before seeding.");
    await connectDatabase();
    const existing = await User.findOne({ email }).select("+password");
    if (existing) { existing.role = "admin"; existing.password = await bcrypt.hash(password, 10); await existing.save(); }
    else await User.create({ name: "Platform Admin", email, password: await bcrypt.hash(password, 10), role: "admin" });
    for (const [index, hostel] of starterHostels.entries()) await Hostel.updateOne({ name: hostel.name, city: hostel.city }, { $set: { ...hostel, roomTypes: index % 2 ? ["mixed-dorm", "female-dorm"] : ["mixed-dorm", "private"], genderPolicy: "mixed", moderationStatus: "approved" } }, { upsert: true });
    console.log(`Seed complete: admin ${email} and ${starterHostels.length} starter hostels are ready.`);
    process.exit(0);
}
seed().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
