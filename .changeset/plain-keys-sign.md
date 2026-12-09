---
"uploadthing": patch
"@uploadthing/shared": patch
---

fix: validate keys in `UTApi.generateSignedURL`

Keys containing `?`, `#`, `\`, tabs or newlines, or `.` / `..` path segments are now rejected with a `BAD_REQUEST` error. Such keys never resolved to the file they named. The signed URL also carries exactly one `expires` param.
