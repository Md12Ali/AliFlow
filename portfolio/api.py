"""JSON endpoints: /api/projects/, /api/projects/<slug>/, /api/inquiries/."""
import json

from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_GET, require_POST

from .forms import InquiryForm
from .models import Project
from .services import (
    allow_inquiry,
    client_fingerprint,
    notify_new_inquiry,
    serialize_project_detail,
    serialize_project_summary,
)


@require_GET
def project_list(request):
    projects = (
        Project.objects.published()
        .select_related("category")
        .prefetch_related("tags")
    )
    category = request.GET.get("category")
    tag = request.GET.get("tag")
    if category:
        projects = projects.filter(category__slug=category)
    if tag:
        projects = projects.filter(tags__slug=tag)
    if request.GET.get("featured") in {"1", "true"}:
        projects = projects.filter(featured=True)
    projects = projects.distinct()
    results = [serialize_project_summary(project) for project in projects]
    return JsonResponse({"count": len(results), "results": results})


@require_GET
def project_detail(request, slug):
    project = get_object_or_404(
        Project.objects.published()
        .select_related("category")
        .prefetch_related("tags", "metrics"),
        slug=slug,
    )
    return JsonResponse(serialize_project_detail(project))


@require_POST
def inquiry_create(request):
    try:
        data = json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        return JsonResponse({"error": "Request body must be valid JSON."}, status=400)
    if not isinstance(data, dict):
        return JsonResponse({"error": "Request body must be a JSON object."}, status=400)

    # Honeypot: real visitors never fill the hidden "website" field. Bots get a fake success and nothing is saved.
    if data.get("website"):
        return JsonResponse({"status": "received"}, status=201)

    fingerprint = client_fingerprint(request)
    if not allow_inquiry(fingerprint):
        return JsonResponse(
            {"error": "Too many enquiries from this connection. Please try again later."},
            status=429,
        )

    form = InquiryForm(data)
    if not form.is_valid():
        errors = {field: [str(message) for message in messages] for field, messages in form.errors.items()}
        return JsonResponse(
            {"error": "Please fix the highlighted fields.", "fields": errors},
            status=422,
        )

    inquiry = form.save(commit=False)
    inquiry.ip_hash = fingerprint
    inquiry.save()
    notify_new_inquiry(inquiry)
    return JsonResponse(
        {
            "status": "received",
            "reference": inquiry.pk,
            "message": "Thanks, your enquiry is in. I will reply within two working days.",
        },
        status=201,
    )
