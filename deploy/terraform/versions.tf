terraform {
  required_version = ">= 1.5.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.40"
    }
  }

  # Partial config: CI passes -backend-config (see .github/workflows). Local: terraform init \
  #   -backend-config="bucket=YOUR_BUCKET" -backend-config="prefix=clawbank-alb"
  backend "gcs" {}
}

provider "google" {
  project = var.project_id
  region  = var.region
}
