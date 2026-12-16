# Cloudinary uploads

Avatar images, product images, and product documents (PDF, PPT, or PPTX) are
uploaded from the Next.js API routes to Cloudinary. MongoDB stores each
Cloudinary secure URL in the user's `avatarUrl` or product's `imageUrl` /
`brochureUrl` field. The Next.js route handlers use `FormData` directly, so
Multer is not needed. Avatar and product image URLs use Cloudinary's automatic
format/quality optimization and are limited to 512px and 1200px respectively;
the original uploaded images remain stored in Cloudinary.

Set either `CLOUDINARY_URL` or the three separate credential variables in
`.env.local` for local development and `.env.docker` for Docker Compose. Get the
values from the Cloudinary dashboard:

```env
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
# Alternatively:
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Keep the API secret private and do not commit either environment file.

## Contact information

The public website displays the contact email and phone number configured in
`src/data/products.ts`. The enquiry form and email delivery are not currently
enabled.

## Password changes

Signed-in users can change their own password from their profile. The change
requires the current password and a new password of at least 12 characters.
Changing it signs out other active sessions.