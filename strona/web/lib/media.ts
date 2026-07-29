// Supported upload types, mirroring the Go backend allow-list
// (apps/api-go/internal/media/service.go: imageExts + videoExts). Keep both in
// sync — the backend rejects anything outside this set, so the file picker must
// offer exactly these to avoid users choosing a file that upload then refuses.
//
// Images: .jpg .jpeg .png .webp  ·  Videos: .mp4 .mov
// Both MIME types and extensions are listed: some OSes map .webp/.mov
// unreliably, and the extension fallback keeps the native picker filtering.
export const SUPPORTED_MEDIA_ACCEPT =
  'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,.jpg,.jpeg,.png,.webp,.mp4,.mov';
