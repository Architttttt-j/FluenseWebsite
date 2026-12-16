import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { Client, Region, User } from "@/lib/models";
import { err, getAuthUserDoc, ok } from "@/lib/utils";

type Context = { params: { id: string } };

export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage regions", 403);
    if (!mongoose.isValidObjectId(params.id)) return err("Invalid region ID");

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

    const region = await Region.findById(params.id);
    if (!region) return err("Region not found", 404);

    const existing = await Region.findOne({
      _id: { $ne: region._id },
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      city: { $regex: `^${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    }).lean();
    if (existing) return err("A region with that name and city already exists", 409);

    const previousName = region.name;
    region.name = name;
    region.city = city;
    await region.save();

    if (previousName !== name) {
      await Promise.all([
        User.updateMany({ regionId: params.id }, { $set: { region: name } }),
        Client.updateMany({ regionId: params.id }, { $set: { region: name } }),
      ]);
    }

    return ok({ id: region._id.toString(), name: region.name, city: region.city });
  } catch (error) {
    console.error("Failed to update region:", error);
    return err("Unable to update region", 500);
  }
}

export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage regions", 403);
    if (!mongoose.isValidObjectId(params.id)) return err("Invalid region ID");

    const region = await Region.findById(params.id).select("name").lean();
    if (!region) return err("Region not found", 404);

    await User.deleteMany({ regionId: params.id, role: { $in: ["mr", "admin"] } });
    await Region.deleteOne({ _id: params.id });

    return ok({ deleted: true });
  } catch (error) {
    console.error("Failed to delete region:", error);
    return err("Unable to delete region", 500);
  }
}
