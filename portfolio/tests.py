import json

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse

from .models import Category, CaseStudyMetric, Inquiry, Project

VALID_INQUIRY = {
    "name": "Sam Rivera",
    "email": "sam@example.com",
    "company": "Example Ltd",
    "scope": Inquiry.Scope.WEB_APP,
    "budget": Inquiry.Budget.BAND_1K_3K,
    "timeline": Inquiry.Timeline.ONE_TO_TWO_MONTHS,
    "message": "We need a booking site with payments and an admin dashboard.",
}


class ProjectApiTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Web app")
        self.published = Project.objects.create(
            title="Published One", tagline="Live", summary="s", category=self.category,
            status=Project.Status.PUBLISHED, featured=True,
        )
        self.draft = Project.objects.create(title="Hidden Draft", tagline="No", summary="s")
        CaseStudyMetric.objects.create(project=self.published, label="Stack", value="Django")

    def test_list_returns_only_published_projects(self):
        response = self.client.get(reverse("api-projects"), secure=True)
        self.assertEqual(response.status_code, 200)
        slugs = [item["slug"] for item in response.json()["results"]]
        self.assertEqual(slugs, ["published-one"])

    def test_list_filters_by_category_and_featured(self):
        response = self.client.get(
            reverse("api-projects"), {"category": "web-app", "featured": "1"}, secure=True
        )
        self.assertEqual(response.json()["count"], 1)
        response = self.client.get(reverse("api-projects"), {"category": "missing"}, secure=True)
        self.assertEqual(response.json()["count"], 0)

    def test_detail_returns_metrics(self):
        response = self.client.get(reverse("api-project-detail", args=["published-one"]), secure=True)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["metrics"], [{"label": "Stack", "value": "Django"}])

    def test_draft_detail_is_not_found(self):
        response = self.client.get(reverse("api-project-detail", args=["hidden-draft"]), secure=True)
        self.assertEqual(response.status_code, 404)

    def test_list_rejects_post(self):
        response = self.client.post(reverse("api-projects"), secure=True)
        self.assertEqual(response.status_code, 405)

    def test_slugs_are_unique_per_model(self):
        second = Project.objects.create(title="Published One", tagline="x", summary="x")
        self.assertEqual(second.slug, "published-one-2")


@override_settings(INQUIRY_RATE_LIMIT=2)
class InquiryApiTests(TestCase):
    def setUp(self):
        cache.clear()

    def post_json(self, payload):
        return self.client.post(
            reverse("api-inquiries"),
            data=json.dumps(payload),
            content_type="application/json",
            secure=True,
        )

    def test_valid_inquiry_is_saved_and_notified(self):
        with self.settings(CONTACT_NOTIFY_EMAIL="owner@example.com"):
            response = self.post_json(VALID_INQUIRY)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["status"], "received")
        self.assertEqual(Inquiry.objects.count(), 1)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["owner@example.com"])
        self.assertTrue(Inquiry.objects.get().ip_hash)

    def test_invalid_inquiry_returns_field_errors(self):
        payload = dict(VALID_INQUIRY, email="not-an-email", message="too short")
        response = self.post_json(payload)
        self.assertEqual(response.status_code, 422)
        fields = response.json()["fields"]
        self.assertIn("email", fields)
        self.assertIn("message", fields)
        self.assertEqual(Inquiry.objects.count(), 0)

    def test_honeypot_pretends_success_but_saves_nothing(self):
        response = self.post_json(dict(VALID_INQUIRY, website="http://spam.example"))
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Inquiry.objects.count(), 0)

    def test_malformed_json_is_rejected(self):
        response = self.client.post(
            reverse("api-inquiries"), data="{not json", content_type="application/json", secure=True
        )
        self.assertEqual(response.status_code, 400)

    def test_rate_limit_blocks_after_threshold(self):
        self.assertEqual(self.post_json(VALID_INQUIRY).status_code, 201)
        self.assertEqual(self.post_json(VALID_INQUIRY).status_code, 201)
        response = self.post_json(VALID_INQUIRY)
        self.assertEqual(response.status_code, 429)
        self.assertEqual(Inquiry.objects.count(), 2)


class PageTests(TestCase):
    def test_index_renders_with_security_headers(self):
        Project.objects.create(
            title="Shown", tagline="Visible tagline", summary="s", status=Project.Status.PUBLISHED
        )
        response = self.client.get(reverse("index"), secure=True)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Visible tagline")
        self.assertContains(response, 'id="case-study"')
        self.assertIn("default-src 'self'", response["Content-Security-Policy"])
        self.assertIn("frame-ancestors 'none'", response["Content-Security-Policy"])
        self.assertIn("csrftoken", response.cookies)

    def test_healthcheck(self):
        response = self.client.get(reverse("healthz"), secure=True)
        self.assertEqual(response.content, b"ok")
