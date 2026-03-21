/** Nest control plane (`backend/`), global prefix `/api`. Baked at build for client bundles. */
export const CONTROL_PLANE_API_BASE =
  process.env.NEXT_PUBLIC_CONTROL_PLANE_API?.trim() || "http://localhost:4000/api";
