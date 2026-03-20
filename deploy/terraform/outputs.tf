output "load_balancer_ip" {
  description = "Reserve this IP in DNS (A/AAAA) for app/api hostnames when using HTTPS."
  value       = google_compute_global_address.lb.address
}

output "https_enabled" {
  value = local.enable_https
}

output "ssl_domains" {
  value = local.ssl_domains
}
