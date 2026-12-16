import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { Region, User } from "@/lib/models";
import { err, getAuthUserDoc, ok, serializeUser } from "@/lib/utils";

type Context = { params: { id: string } };

export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage regional users", 403);
    if (!mongoose.isValidObjectId(params.id)) return err("Invalid user ID");

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return err("Invalid user details");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return err("Invalid user details");

    const fields = body as Record<string, unknown>;
    const role = fields.role;
    const regionId = typeof fields.regionId === "string" ? fields.regionId : "";
    if (role !== "mr" && role !== "admin") return err("Role must be MR or regional admin");
    if (!regionId || !mongoose.isValidObjectId(regionId)) return err("Select a valid region");

    const target = await User.findById(params.id);
    if (!target) return err("User not found", 404);
    if (target.role !== "mr" && target.role !== "admin") {
      return err("Head Admin accounts cannot be changed here", 403);
    }

    const region = await Region.findById(regionId).select("name");
    if (!region) return err("Region not found", 404);

    const accessChanged = target.role !== role || target.regionId !== regionId;
    target.role = role;
    target.regionId = regionId;
    target.region = region.name;
    if (accessChanged) target.authVersion = (target.authVersion || 0) + 1;
    await target.save();

    return ok(serializeUser(target));
  } catch (error) {
    console.error("Failed to update regional user:", error);
    return err("Unable to update regional user", 500);
  }
}
