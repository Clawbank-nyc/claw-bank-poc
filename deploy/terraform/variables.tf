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

# HTTPS: the load balancer terminates TLS (managed cert); traffic to Cloud Run is HTTP.
# Set app_hostname for a public site; leave api_hostname empty to route 100% of LB traffic to the frontend.
variable "app_hostname" {
  type        = string
  default     = ""
  description = "FQDN for the Next.js frontend (DNS A/AAAA → LB IP). Enables HTTPS on :443 + HTTP→HTTPS redirect when set."
}

variable "api_hostname" {
  type        = string
  default     = ""
  description = "Optional. FQDN for Nest on a second host. If empty, the LB only targets the frontend Cloud Run service."
}
