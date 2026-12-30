from django.urls import path

from . import api, views

urlpatterns = [
    path("", views.index, name="index"),
    path("healthz/", views.healthz, name="healthz"),
    path("api/projects/", api.project_list, name="api-projects"),
    path("api/projects/<slug:slug>/", api.project_detail, name="api-project-detail"),
    path("api/inquiries/", api.inquiry_create, name="api-inquiries"),
]
