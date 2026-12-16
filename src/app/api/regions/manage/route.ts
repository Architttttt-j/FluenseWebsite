import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Region, User, Visit } from "@/lib/models";
import { err, getAuthUserDoc, ok } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage regions", 403);

    const regions = await Region.find({}).select("name city").sort({ city: 1, name: 1 }).lean();
    const regionIds = regions.map((region) => String(region._id));
    const users = regionIds.length
      ? await User.find({ regionId: { $in: regionIds }, role: { $in: ["mr", "admin"] } })
          .select("name email role status regionId")
          .sort({ name: 1 })
          .lean()
      : [];
    const mrIds = users.filter((user) => user.role === "mr").map((user) => String(user._id));
    const visitCounts = mrIds.length
      ? await Visit.aggregate([
          { $match: { mrId: { $in: mrIds } } },
          { $group: { _id: "$mrId", count: { $sum: 1 } } },
        ])
      : [];
    const visitCountByMr = new Map<string, number>(
      visitCounts.map((entry: { _id: string; count: number }) => [entry._id, entry.count])
    );
    const usersByRegion = new Map<string, typeof users>();

    for (const user of users) {
      const regionUsers = usersByRegion.get(user.regionId!) || [];
      regionUsers.push(user);
      usersByRegion.set(user.regionId!, regionUsers);
    }

    return ok({
      regions: regions.map((region) => {
        const regionUsers = usersByRegion.get(String(region._id)) || [];
        const mrs = regionUsers
          .filter((user) => user.role === "mr")
          .map((user) => ({
            id: String(user._id),
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status,
          }));
        const regionalAdmins = regionUsers
          .filter((user) => user.role === "admin")
          .map((user) => ({
            id: String(user._id),
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status,
          }));

        return {
          id: String(region._id),
          name: region.name,
          city: region.city,
          visitCount: mrs.reduce((total, mr) => total + (visitCountByMr.get(mr.id) || 0), 0),
          mrs,
          regionalAdmins,
        };
      }),
    });
  } catch (error) {
    console.error("Failed to load region management data:", error);
    return err("Unable to load regions", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage regions", 403);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return err("Invalid region details");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return err("Invalid region details");

    const fields = body as Record<string, unknown>;
    const name = typeof fields.name === "string" ? fields.name.trim() : "";
    const city = typeof fields.city === "string" ? fields.city.trim() : "";
    if (!name || !city) return err("Region name and city are required");
    if (name.length > 100 || city.length > 100) return err("Region name and city must be 100 characters or fewer");

    const existing = await Region.findOne({
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      city: { $regex: `^${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    }).lean();
    if (existing) return err("A region with that name and city already exists", 409);

    const region = await Region.create({ name, city });
    return ok({ id: region._id.toString(), name: region.name, city: region.city }, 201);
  } catch (error) {
    console.error("Failed to create region:", error);
    return err("Unable to create region", 500);
  }
}
