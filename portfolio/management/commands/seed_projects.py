from pathlib import Path

from django.core.management import call_command
from django.core.management.base import BaseCommand

from portfolio.models import Project

FIXTURE = Path(__file__).resolve().parents[2] / "fixtures" / "projects.json"


class Command(BaseCommand):
    help = "Load the seed projects, but only when the database has no projects yet."

    def handle(self, *args, **options):
        if Project.objects.exists():
            self.stdout.write("Projects already present; skipping seed.")
            return
        call_command("loaddata", str(FIXTURE), verbosity=0)
        self.stdout.write(f"Seeded {Project.objects.count()} projects.")
