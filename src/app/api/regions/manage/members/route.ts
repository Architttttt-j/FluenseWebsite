import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { hashPassword } from "@/lib/auth";
import { Region, User } from "@/lib/models";
import { err, getAuthUserDoc, ok, serializeUser } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage regional users", 403);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return err("Invalid user details");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return err("Invalid user details");

    const fields = body as Record<string, unknown>;
    const name = typeof fields.name === "string" ? fields.name.trim() : "";
    const email = typeof fields.email === "string" ? fields.email.trim().toLowerCase() : "";
    const password = typeof fields.password === "string" ? fields.password : "";
    const role = fields.role;
    const regionId = typeof fields.regionId === "string" ? fields.regionId : "";
    const phone = typeof fields.phone === "string" ? fields.phone.trim() : "";

    if (!name || !email || !password || !regionId) return err("Name, email, password and region are required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Enter a valid email address");
    if (name.length > 100 || email.length > 254 || phone.length > 30) return err("User details exceed the allowed length");
    if (password.length < 12 || password.length > 72) return err("Password must be between 12 and 72 characters");
    if (role !== "mr" && role !== "admin") return err("Role must be MR or regional admin");
    if (!mongoose.isValidObjectId(regionId)) return err("Select a valid region");

    const region = await Region.findById(regionId).select("name");
    if (!region) return err("Region not found", 404);
    if (await User.exists({ email })) return err("Email already in use", 409);

    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      role,
      regionId,
      region: region.name,
      phone: phone || null,
    });

    return ok(serializeUser(user), 201);
  } catch (error) {
    console.error("Failed to create regional user:", error);
    return err("Unable to create regional user", 500);
  }
}
