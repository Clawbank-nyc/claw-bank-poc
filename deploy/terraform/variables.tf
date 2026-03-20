variable "project_id" {
  type        = string
  description = "GCP project ID"
}

variable "region" {
  type        = string
  description = "Region where Cloud Run services and regional NEGs live"
}

variable "name_prefix" {
  type        = string
  default     = "clawbank"
  description = "Prefix for global resource names"
}

variable "frontend_cloud_run_service" {
  type        = string
  description = "Cloud Run service name for the Next.js app"
}

variable "backend_cloud_run_service" {
  type        = string
  description = "Cloud Run service name for the NestJS API"
}

# Hostnames for host-based routing + Google-managed TLS (e.g. app.example.com / api.example.com).
# Leave both empty for HTTP-only LB on :80 (good for smoke tests). Set both for split routing + HTTPS.
variable "app_hostname" {
  type        = string
  default     = ""
  description = "FQDN for the frontend (must match DNS A/AAAA to the LB IP before cert becomes ACTIVE)"
}

variable "api_hostname" {
  type        = string
  default     = ""
  description = "FQDN for the Nest API (global prefix /api on the Nest service)"
}
