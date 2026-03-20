# Global external Application Load Balancer (EXTERNAL_MANAGED) → Cloud Run via serverless NEGs.
# Requires Cloud Run services to exist before apply (deploy containers first).

locals {
  # TLS: Google terminates HTTPS on the LB; Cloud Run sees HTTP from the serverless NEG.
  ssl_domains  = compact([var.app_hostname, var.api_hostname])
  enable_https = length(local.ssl_domains) > 0
  # Optional second host → Nest; omit api_hostname to send all LB traffic to the frontend only.
  attach_api_to_lb = var.api_hostname != ""
}

data "google_project" "project" {
  project_id = var.project_id
}

resource "google_project_service" "compute" {
  project            = var.project_id
  service            = "compute.googleapis.com"
  disable_on_destroy = false
}

# Load Balancer invokes Cloud Run (serverless NEG pattern; gcloud deploy uses Cloud Run v2)
resource "google_cloud_run_v2_service_iam_member" "lb_invoker_frontend" {
  project  = var.project_id
  location = var.region
  name     = var.frontend_cloud_run_service
  role     = "roles/run.invoker"
  member   = "serviceAccount:${data.google_project.project.number}-compute@developer.gserviceaccount.com"
}

resource "google_cloud_run_v2_service_iam_member" "lb_invoker_backend" {
  count = local.attach_api_to_lb ? 1 : 0

  project  = var.project_id
  location = var.region
  name     = var.backend_cloud_run_service
  role     = "roles/run.invoker"
  member   = "serviceAccount:${data.google_project.project.number}-compute@developer.gserviceaccount.com"
}

resource "google_compute_region_network_endpoint_group" "frontend" {
  name                  = "${var.name_prefix}-fe-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  project               = var.project_id

  cloud_run {
    service = var.frontend_cloud_run_service
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_region_network_endpoint_group" "backend" {
  count = local.attach_api_to_lb ? 1 : 0

  name                  = "${var.name_prefix}-be-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  project               = var.project_id

  cloud_run {
    service = var.backend_cloud_run_service
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_backend_service" "frontend" {
  name                  = "${var.name_prefix}-fe-bs"
  project               = var.project_id
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  timeout_sec           = 30

  backend {
    group = google_compute_region_network_endpoint_group.frontend.id
  }

  log_config {
    enable      = true
    sample_rate = 1.0
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_backend_service" "backend" {
  count = local.attach_api_to_lb ? 1 : 0

  name                  = "${var.name_prefix}-be-bs"
  project               = var.project_id
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  timeout_sec           = 30

  backend {
    group = google_compute_region_network_endpoint_group.backend[0].id
  }

  log_config {
    enable      = true
    sample_rate = 1.0
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_url_map" "main" {
  name            = "${var.name_prefix}-url-map"
  project         = var.project_id
  default_service = google_compute_backend_service.frontend.id

  dynamic "host_rule" {
    for_each = var.app_hostname != "" ? [var.app_hostname] : []
    content {
      hosts        = [host_rule.value]
      path_matcher = "frontend"
    }
  }

  dynamic "host_rule" {
    for_each = var.api_hostname != "" ? [var.api_hostname] : []
    content {
      hosts        = [host_rule.value]
      path_matcher = "backend"
    }
  }

  dynamic "path_matcher" {
    for_each = var.app_hostname != "" ? [1] : []
    content {
      name            = "frontend"
      default_service = google_compute_backend_service.frontend.id
    }
  }

  dynamic "path_matcher" {
    for_each = local.attach_api_to_lb ? [1] : []
    content {
      name            = "backend"
      default_service = google_compute_backend_service.backend[0].id
    }
  }
}

# --- HTTPS (optional): requires DNS pointing to LB IP for each domain in the cert ---
resource "google_compute_managed_ssl_certificate" "main" {
  count   = local.enable_https ? 1 : 0
  name    = "${var.name_prefix}-ssl"
  project = var.project_id

  managed {
    domains = local.ssl_domains
  }

  lifecycle {
    create_before_destroy = true
  }

  depends_on = [google_project_service.compute]
}

resource "google_compute_target_https_proxy" "main" {
  count   = local.enable_https ? 1 : 0
  name    = "${var.name_prefix}-https-proxy"
  project = var.project_id
  url_map = google_compute_url_map.main.id
  ssl_certificates = [
    google_compute_managed_ssl_certificate.main[0].id
  ]
}

resource "google_compute_url_map" "https_redirect" {
  count   = local.enable_https ? 1 : 0
  name    = "${var.name_prefix}-https-redirect"
  project = var.project_id

  default_url_redirect {
    https_redirect         = true
    strip_query            = false
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
  }
}

resource "google_compute_target_http_proxy" "redirect" {
  count   = local.enable_https ? 1 : 0
  name    = "${var.name_prefix}-http-redirect-proxy"
  project = var.project_id
  url_map = google_compute_url_map.https_redirect[0].id
}

resource "google_compute_target_http_proxy" "http_only" {
  count   = local.enable_https ? 0 : 1
  name    = "${var.name_prefix}-http-proxy"
  project = var.project_id
  url_map = google_compute_url_map.main.id
}

resource "google_compute_global_address" "lb" {
  name    = "${var.name_prefix}-lb-ip"
  project = var.project_id

  depends_on = [google_project_service.compute]
}

resource "google_compute_global_forwarding_rule" "https" {
  count                 = local.enable_https ? 1 : 0
  name                  = "${var.name_prefix}-https-fr"
  project               = var.project_id
  load_balancing_scheme = "EXTERNAL_MANAGED"
  target                = google_compute_target_https_proxy.main[0].id
  port_range            = "443"
  ip_address            = google_compute_global_address.lb.self_link
}

resource "google_compute_global_forwarding_rule" "http_redirect" {
  count                 = local.enable_https ? 1 : 0
  name                  = "${var.name_prefix}-http-redirect-fr"
  project               = var.project_id
  load_balancing_scheme = "EXTERNAL_MANAGED"
  target                = google_compute_target_http_proxy.redirect[0].id
  port_range            = "80"
  ip_address            = google_compute_global_address.lb.self_link
}

resource "google_compute_global_forwarding_rule" "http" {
  count                 = local.enable_https ? 0 : 1
  name                  = "${var.name_prefix}-http-fr"
  project               = var.project_id
  load_balancing_scheme = "EXTERNAL_MANAGED"
  target                = google_compute_target_http_proxy.http_only[0].id
  port_range            = "80"
  ip_address            = google_compute_global_address.lb.self_link
}
