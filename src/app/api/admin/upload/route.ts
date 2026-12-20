import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminSession } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const VIDEO_MAX_BYTES = 20 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};
const VIDEO_EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
};

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      const cookieStore = await cookies();
      const hasSessionCookie = Boolean(cookieStore.get("nb_admin")?.value);
      console.warn("[admin/upload] unauthorized upload attempt", {
        hasSessionCookie,
        host: request.headers.get("host"),
        origin: request.headers.get("origin"),
        referer: request.headers.get("referer"),
        proto: request.headers.get("x-forwarded-proto"),
      });
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      console.warn("[admin/upload] missing file", { user: session.username });
      return NextResponse.json(
        { error: "Choose an image or video to upload." },
        { status: 400 }
      );
    }

    const imageExtension = IMAGE_EXTENSIONS[file.type];
    const videoExtension = VIDEO_EXTENSIONS[file.type];
    const extension = imageExtension ?? videoExtension;

    if (!extension) {
      console.warn("[admin/upload] unsupported file type", {
        user: session.username,
        type: file.type,
        name: file.name,
        size: file.size,
      });
      return NextResponse.json(
        { error: "Use a JPG, PNG, WebP, AVIF or MP4 file." },
        { status: 400 }
      );
    }

    const isVideo = Boolean(videoExtension);
    const maxBytes = isVideo ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES;

    if (file.size > maxBytes) {
      console.warn("[admin/upload] file too large", {
        user: session.username,
        type: file.type,
        size: file.size,
        maxBytes,
      });
      return NextResponse.json(
        {
          error: isVideo
            ? "Each video must be 20 MB or smaller."
            : "Each image must be 2 MB or smaller.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = isVideo
      ? `${createHash("sha256").update(buffer).digest("hex").slice(0, 32)}.${extension}`
      : `${Date.now()}-${randomBytes(8).toString("hex")}.${extension}`;
    const folder = isVideo ? "videos" : "products";
    const directory = path.join(process.cwd(), "public", "uploads", folder);

    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), buffer);

    const url = `/uploads/${folder}/${filename}`;
    console.info("[admin/upload] upload ok", {
      user: session.username,
      folder,
      filename,
      size: file.size,
      type: file.type,
    });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("[admin/upload] upload failed", {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json(
      { error: "Could not upload the file. Please try again." },
      { status: 500 }
    );
  }
}
