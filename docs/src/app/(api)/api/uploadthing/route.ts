import { createUploadthing } from "uploadthing/next";

const f = createUploadthing();
const _router = {
  mockRoute: f(["image"])
    .middleware(() => {
      throw new Error("This is just a mock route, you cant use it");
      return {};
    })
    .onUploadComplete(() => undefined),
};
export type UploadRouter = typeof _router;

// The router supplies types for the theming demos, not an upload endpoint.
export function GET() {
  return new Response(null, { status: 404 });
}

export const POST = GET;
