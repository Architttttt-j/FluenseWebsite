import { v2 as cloudinary, type UploadApiOptions, type UploadApiResponse } from "cloudinary";

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    return cloudinary;
  }

  if (!process.env.CLOUDINARY_URL) {
    throw new Error("Cloudinary is not configured. Set CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.");
  }

  const config = cloudinary.config();
  if (!config.cloud_name || !config.api_key || !config.api_secret) {
    throw new Error("CLOUDINARY_URL is missing valid Cloudinary credentials.");
  }
  cloudinary.config({ secure: true });
  return cloudinary;
}

export function uploadToCloudinary(
  buffer: Buffer,
  options: UploadApiOptions
): Promise<UploadApiResponse> {
  const client = configureCloudinary();

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(options, (error, result) => {
      if (error) {
        reject(error);
      } else if (!result) {
        reject(new Error("Cloudinary did not return an upload result."));
      } else {
        resolve(result);
      }
    });

    stream.end(buffer);
  });
}

export function optimizedImageUrl(secureUrl: string, maxWidth: number, maxHeight: number): string {
  const uploadPath = "/image/upload/";
  const uploadPathIndex = secureUrl.indexOf(uploadPath);
  if (uploadPathIndex === -1) {
    throw new Error("Cloudinary returned an unexpected image URL.");
  }

  const insertionPoint = uploadPathIndex + uploadPath.length;
  const transformation = `f_auto,q_auto,c_limit,w_${maxWidth},h_${maxHeight}/`;
  return `${secureUrl.slice(0, insertionPoint)}${transformation}${secureUrl.slice(insertionPoint)}`;
}
