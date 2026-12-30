from django.contrib import admin

from .models import Category, CaseStudyMetric, Inquiry, Project, TechTag, Testimonial


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "order")
    list_editable = ("order",)
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name",)


@admin.register(TechTag)
class TechTagAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name",)


class CaseStudyMetricInline(admin.TabularInline):
    model = CaseStudyMetric
    extra = 1
    fields = ("label", "value", "order")


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "status", "featured", "order", "updated_at")
    list_editable = ("status", "featured", "order")
    list_filter = ("status", "featured", "category")
    search_fields = ("title", "tagline", "summary")
    prepopulated_fields = {"slug": ("title",)}
    filter_horizontal = ("tags",)
    inlines = [CaseStudyMetricInline]
    fieldsets = (
        (None, {"fields": ("title", "slug", "tagline", "summary", "architecture")}),
        ("Links and taxonomy", {"fields": ("category", "tags", "live_url", "repo_url")}),
        ("Publishing", {"fields": ("status", "featured", "order")}),
        ("SEO", {"fields": ("meta_title", "meta_description"), "classes": ("collapse",)}),
    )
    actions = ["publish_selected", "unpublish_selected"]

    @admin.action(description="Publish selected projects")
    def publish_selected(self, request, queryset):
        updated = queryset.update(status=Project.Status.PUBLISHED)
        self.message_user(request, f"{updated} project(s) published.")

    @admin.action(description="Move selected projects back to draft")
    def unpublish_selected(self, request, queryset):
        updated = queryset.update(status=Project.Status.DRAFT)
        self.message_user(request, f"{updated} project(s) moved to draft.")


@admin.register(Testimonial)
class TestimonialAdmin(admin.ModelAdmin):
    list_display = ("author_name", "author_role", "project", "published", "featured", "order")
    list_editable = ("published", "featured", "order")
    list_filter = ("published", "featured")
    search_fields = ("author_name", "quote")
    prepopulated_fields = {"slug": ("author_name",)}


@admin.register(Inquiry)
class InquiryAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "scope", "budget", "timeline", "status", "created_at")
    list_editable = ("status",)
    list_filter = ("status", "scope", "budget", "timeline", "created_at")
    search_fields = ("name", "email", "company", "message")
    readonly_fields = ("name", "email", "company", "scope", "budget", "timeline", "message", "created_at")
    actions = ["mark_reviewing", "mark_replied", "mark_archived"]

    def has_add_permission(self, request):
        return False

    def _set_status(self, request, queryset, status, label):
        updated = queryset.update(status=status)
        self.message_user(request, f"{updated} enquiry(ies) marked as {label}.")

    @admin.action(description="Mark as reviewing")
    def mark_reviewing(self, request, queryset):
        self._set_status(request, queryset, Inquiry.Status.REVIEWING, "reviewing")

    @admin.action(description="Mark as replied")
    def mark_replied(self, request, queryset):
        self._set_status(request, queryset, Inquiry.Status.REPLIED, "replied")

    @admin.action(description="Archive")
    def mark_archived(self, request, queryset):
        self._set_status(request, queryset, Inquiry.Status.ARCHIVED, "archived")
