import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Product } from "@/lib/models";
import { err, getAuthUserDoc, ok, serializeDoc } from "@/lib/utils";
import { uploadToCloudinary } from "@/lib/cloudinary";

type Context = { params: { id: string } };

export const runtime = "nodejs";

const documentTypes: Record<string, { extension: string; mimeType: string }> = {
  ".pdf": { extension: "pdf", mimeType: "application/pdf" },
  ".ppt": { extension: "ppt", mimeType: "application/vnd.ms-powerpoint" },
  ".pptx": {
    extension: "pptx",
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
};

export async function POST(req: NextRequest, { params }: Context) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);
    if (me.role !== "head_admin") return err("Only the head admin can manage products", 403);

    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return err("No product document provided");
    const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] || "";
    const documentType = documentTypes[extension];
    if (!documentType || file.type !== documentType.mimeType) {
      return err("Invalid document type. Use PDF, PPT or PPTX.");
    }
    if (file.size === 0) return err("The selected document is empty.");
    if (file.size > 10 * 1024 * 1024) return err("Brochure is too large. Maximum size is 10MB.");

    const product = await Product.findById(params.id);
    if (!product) return err("Product not found", 404);

    const uploaded = await uploadToCloudinary(
      Buffer.from(await file.arrayBuffer()),
      {
        folder: "fluense/products/documents",
        public_id: `product_${params.id}.${documentType.extension}`,
        overwrite: true,
        resource_type: "raw",
        type: "upload",
        access_mode: "public",
      }
    );
    product.brochureUrl = uploaded.secure_url;
    await product.save();
    return ok(serializeDoc(product));
  } catch (e: any) {
    return err(e.message, 500);
  }
}
