import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { User } from "@/lib/models";
import { ok, err, serializeUser, getAuthUserDoc } from "@/lib/utils";
import { optimizedImageUrl, uploadToCloudinary } from "@/lib/cloudinary";

type Ctx = { params: { id: string } };

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role === "mr" && me._id.toString() !== params.id) return err("You can only change your own avatar", 403);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) return err("No file provided");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) return err("Invalid file type. Use JPG, PNG or WebP.");

    const maxSizeMb = Number.parseInt(process.env.MAX_FILE_SIZE_MB || "5", 10);
    if (file.size === 0) return err("The selected image is empty.");
    if (file.size > maxSizeMb * 1024 * 1024) return err(`File too large. Max ${maxSizeMb}MB.`);

    const user = await User.findById(params.id);
    if (!user) return err("User not found", 404);

    const uploaded = await uploadToCloudinary(
      Buffer.from(await file.arrayBuffer()),
      {
        folder: "fluense/avatars",
        public_id: `user_${params.id}`,
        overwrite: true,
        resource_type: "image",
      }
    );
    user.avatarUrl = optimizedImageUrl(uploaded.secure_url, 512, 512);
    await user.save();
    return ok(serializeUser(user));
  } catch (e: any) {
    console.error(e);
    return err(e.message, 500);
  }
}
