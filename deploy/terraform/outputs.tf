output "load_balancer_ip" {
  description = "Point app (and optional api) DNS A/AAAA here. HTTPS terminates on the LB; Cloud Run receives HTTP."
  value       = google_compute_global_address.lb.address
}

output "https_enabled" {
  value = local.enable_https
}

output "ssl_domains" {
  value = local.ssl_domains
}
