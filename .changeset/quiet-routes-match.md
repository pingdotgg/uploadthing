---
"uploadthing": patch
---

fix: match upload callbacks to the route they were registered for

The route slug is now stored alongside the middleware metadata when an upload is registered, and checked when the callback comes back. A callback whose slug does not match the route it was sent to is rejected with a `BAD_REQUEST` error. The slug is removed before the metadata reaches `onUploadComplete`.
