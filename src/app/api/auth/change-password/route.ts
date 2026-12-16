import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { User } from "@/lib/models";
import { getAuthUser, hashPassword, signToken, verifyPassword } from "@/lib/auth";
import { err, ok } from "@/lib/utils";

const minimumPasswordLength = 12;
const maximumPasswordBytes = 72;

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const authUser = await getAuthUser(req);
    if (!authUser) return err("Unauthorized", 401);
    if (authUser.impersonatedBy) return err("Password cannot be changed while impersonating another user", 403);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return err("Invalid password change request", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return err("Invalid password change request", 400);
    }

    const { currentPassword, newPassword } = body as Record<string, unknown>;
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
      return err("Current and new passwords are required", 400);
    }
    if (newPassword.length < minimumPasswordLength) {
      return err(`New password must be at least ${minimumPasswordLength} characters long`, 400);
    }
    if (Buffer.byteLength(newPassword, "utf8") > maximumPasswordBytes) {
      return err("New password must be no more than 72 UTF-8 bytes", 400);
    }
    if (currentPassword === newPassword) {
      return err("New password must be different from your current password", 400);
    }

    const user = await User.findById(authUser.sub);
    if (!user || user.status !== "active") return err("Unauthorized", 401);
    if ((authUser.tokenVersion ?? 0) !== (user.authVersion ?? 0)) return err("Unauthorized", 401);

    const currentPasswordIsValid = await verifyPassword(currentPassword, user.passwordHash);
    if (!currentPasswordIsValid) return err("Current password is incorrect", 400);

    const passwordHash = await hashPassword(newPassword);
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, passwordHash: user.passwordHash },
      { $set: { passwordHash }, $inc: { authVersion: 1 } },
      { new: true }
    );
    if (!updatedUser) {
      return err("Password could not be changed. Please try again.", 409);
    }

    const accessToken = await signToken({
      sub: updatedUser._id.toString(),
      role: updatedUser.role,
      email: updatedUser.email,
      tokenVersion: updatedUser.authVersion,
    });

    return ok({ changed: true, access_token: accessToken, token_type: "bearer" });
  } catch (error) {
    console.error("Failed to change user password:", error);
    return err("Unable to change password right now", 500);
  }
}
