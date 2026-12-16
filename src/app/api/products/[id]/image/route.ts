import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Product } from "@/lib/models";
import { err, getAuthUserDoc, ok, serializeDoc } from "@/lib/utils";
import { optimizedImageUrl, uploadToCloudinary } from "@/lib/cloudinary";

type Context = { params: { id: string } };

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: Context) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage products", 403);

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") return err("No image provided");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return err("Invalid image type. Use JPG, PNG or WebP.");
    }
    if (file.size === 0) return err("The selected image is empty.");
    if (file.size > 5 * 1024 * 1024) return err("Image is too large. Maximum size is 5MB.");

    const product = await Product.findById(params.id);
    if (!product) return err("Product not found", 404);

    const uploaded = await uploadToCloudinary(
      Buffer.from(await file.arrayBuffer()),
      {
        folder: "fluense/products/images",
        public_id: `product_${params.id}`,
        overwrite: true,
        resource_type: "image",
      }
    );
    product.imageUrl = optimizedImageUrl(uploaded.secure_url, 1200, 1200);
    await product.save();
    return ok(serializeDoc(product));
  } catch (e: any) {
    console.error(e);
    return err(e.message || "Unable to upload product image", 500);
  }
}
