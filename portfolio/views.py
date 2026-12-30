from django.http import HttpResponse
from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET

from .models import Category, Inquiry, Project, Testimonial
from .services import serialize_project_detail


@require_GET
@ensure_csrf_cookie
def index(request):
    projects = list(
        Project.objects.published()
        .select_related("category")
        .prefetch_related("tags", "metrics")
    )
    context = {
        "projects": projects,
        "projects_json": [serialize_project_detail(project) for project in projects],
        "categories": Category.objects.filter(projects__in=projects).distinct(),
        "testimonials": Testimonial.objects.filter(published=True).select_related("project"),
        "scope_choices": Inquiry.Scope.choices,
        "budget_choices": Inquiry.Budget.choices,
        "timeline_choices": Inquiry.Timeline.choices,
    }
    return render(request, "portfolio/index.html", context)


@require_GET
def healthz(request):
    return HttpResponse("ok", content_type="text/plain")
