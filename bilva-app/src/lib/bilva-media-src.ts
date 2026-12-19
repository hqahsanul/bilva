/** Next optimizes images inside the storefront container. localhost MinIO is not that container. */
export function browserLoadsMedia(src: string) {
  return /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//i.test(src);
}
