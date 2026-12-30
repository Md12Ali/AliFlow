"""Serializers, spam and rate-limit helpers, and the new-enquiry notification hook."""
import hashlib
import hmac
import json
import logging
import urllib.request

from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail

logger = logging.getLogger(__name__)

RATE_WINDOW_SECONDS = 3600


def serialize_project_summary(project):
    category = project.category
    return {
        "id": project.id,
        "slug": project.slug,
        "title": project.title,
        "tagline": project.tagline,
        "category": category.slug if category else None,
        "category_name": category.name if category else None,
        "tags": [tag.name for tag in project.tags.all()],
        "featured": project.featured,
        "live_url": project.live_url,
        "repo_url": project.repo_url,
    }


def serialize_project_detail(project):
    data = serialize_project_summary(project)
    data.update(
        {
            "summary": project.summary,
            "architecture": project.architecture,
            "metrics": [{"label": m.label, "value": m.value} for m in project.metrics.all()],
            "meta_title": project.meta_title or project.title,
            "meta_description": project.meta_description or project.tagline,
        }
    )
    return data


def client_fingerprint(request):
    """Hash the client IP with the secret key so raw addresses are never stored."""
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip = forwarded.split(",")[0].strip() or request.META.get("REMOTE_ADDR", "unknown")
    return hmac.new(settings.SECRET_KEY.encode(), ip.encode(), hashlib.sha256).hexdigest()


def allow_inquiry(fingerprint):
    """Fixed-window limiter: at most INQUIRY_RATE_LIMIT enquiries per client per hour."""
    key = f"inquiry:{fingerprint}"
    cache.add(key, 0, RATE_WINDOW_SECONDS)
    try:
        count = cache.incr(key)
    except ValueError:
        cache.set(key, 1, RATE_WINDOW_SECONDS)
        count = 1
    return count <= settings.INQUIRY_RATE_LIMIT


def notify_new_inquiry(inquiry):
    """Email and webhook notification stub. Failures are logged, never raised to the visitor."""
    subject = f"New enquiry: {inquiry.get_scope_display()} from {inquiry.name}"
    body = (
        f"Scope: {inquiry.get_scope_display()}\n"
        f"Budget: {inquiry.get_budget_display()}\n"
        f"Timeline: {inquiry.get_timeline_display()}\n"
        f"From: {inquiry.name} <{inquiry.email}>\n"
        f"Company: {inquiry.company or '-'}\n\n"
        f"{inquiry.message}\n"
    )

    if settings.CONTACT_NOTIFY_EMAIL:
        try:
            send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [settings.CONTACT_NOTIFY_EMAIL])
        except Exception:  # noqa: BLE001 - notification must not break the request
            logger.exception("Could not send enquiry email for inquiry %s", inquiry.pk)

    if settings.INQUIRY_WEBHOOK_URL:
        payload = json.dumps(
            {
                "id": inquiry.pk,
                "scope": inquiry.scope,
                "budget": inquiry.budget,
                "timeline": inquiry.timeline,
                "name": inquiry.name,
                "email": inquiry.email,
                "created_at": inquiry.created_at.isoformat(),
            }
        ).encode()
        request = urllib.request.Request(
            settings.INQUIRY_WEBHOOK_URL,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=5):  # noqa: S310 - URL is set by the operator
                pass
        except Exception:  # noqa: BLE001
            logger.exception("Webhook delivery failed for inquiry %s", inquiry.pk)
