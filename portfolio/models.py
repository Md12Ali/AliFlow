from django.db import models
from django.utils.text import slugify


def unique_slug(instance, value):
    """Return a slug for value that is unique for the instance's model."""
    base = slugify(value)[:80] or "item"
    model = type(instance)
    slug, counter = base, 2
    while model.objects.filter(slug=slug).exclude(pk=instance.pk).exists():
        slug = f"{base}-{counter}"
        counter += 1
    return slug


class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]
        verbose_name_plural = "categories"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class TechTag(models.Model):
    name = models.CharField(max_length=60, unique=True)
    slug = models.SlugField(max_length=70, unique=True, blank=True)

    class Meta:
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class ProjectQuerySet(models.QuerySet):
    def published(self):
        return self.filter(status=Project.Status.PUBLISHED)


class Project(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    title = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    tagline = models.CharField(max_length=180)
    summary = models.TextField()
    architecture = models.TextField(blank=True, help_text="Architecture notes shown in the case study.")
    category = models.ForeignKey(
        Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="projects"
    )
    tags = models.ManyToManyField(TechTag, blank=True, related_name="projects")
    live_url = models.URLField(blank=True)
    repo_url = models.URLField(blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT, db_index=True)
    featured = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)
    meta_title = models.CharField(max_length=70, blank=True)
    meta_description = models.CharField(max_length=160, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = ProjectQuerySet.as_manager()

    class Meta:
        ordering = ["order", "title"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.title)
        super().save(*args, **kwargs)

    @property
    def is_published(self):
        return self.status == self.Status.PUBLISHED

    def __str__(self):
        return self.title


class CaseStudyMetric(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="metrics")
    label = models.CharField(max_length=80)
    value = models.CharField(max_length=120)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.project}: {self.label}"


class Testimonial(models.Model):
    author_name = models.CharField(max_length=120)
    author_role = models.CharField(max_length=120, blank=True)
    quote = models.TextField()
    project = models.ForeignKey(
        Project, null=True, blank=True, on_delete=models.SET_NULL, related_name="testimonials"
    )
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    featured = models.BooleanField(default=False)
    published = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.author_name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.author_name


class Inquiry(models.Model):
    class Scope(models.TextChoices):
        WEB_APP = "web_app", "Web app"
        ECOMMERCE = "ecommerce", "E-commerce"
        BRAND_UI = "brand_ui", "Brand & UI"
        PWA = "pwa", "PWA"

    class Budget(models.TextChoices):
        UNDER_1K = "under_1k", "Under £1,000"
        BAND_1K_3K = "1k_3k", "£1,000 – £3,000"
        BAND_3K_8K = "3k_8k", "£3,000 – £8,000"
        OVER_8K = "8k_plus", "£8,000 and up"
        UNSURE = "unsure", "Not sure yet"

    class Timeline(models.TextChoices):
        ASAP = "asap", "As soon as possible"
        ONE_TO_TWO_MONTHS = "1_2_months", "Within 1–2 months"
        THREE_PLUS_MONTHS = "3_plus_months", "3+ months"
        FLEXIBLE = "flexible", "Flexible"

    class Status(models.TextChoices):
        NEW = "new", "New"
        REVIEWING = "reviewing", "Reviewing"
        REPLIED = "replied", "Replied"
        ARCHIVED = "archived", "Archived"

    name = models.CharField(max_length=120)
    email = models.EmailField()
    company = models.CharField(max_length=120, blank=True)
    scope = models.CharField(max_length=20, choices=Scope.choices)
    budget = models.CharField(max_length=20, choices=Budget.choices)
    timeline = models.CharField(max_length=20, choices=Timeline.choices)
    message = models.TextField(max_length=4000)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.NEW, db_index=True)
    ip_hash = models.CharField(max_length=64, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.get_scope_display()})"
