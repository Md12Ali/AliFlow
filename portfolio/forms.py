from django import forms
from django.core.exceptions import ValidationError

from .models import Inquiry


class InquiryForm(forms.ModelForm):
    class Meta:
        model = Inquiry
        fields = ["name", "email", "company", "scope", "budget", "timeline", "message"]

    def clean_name(self):
        name = self.cleaned_data["name"].strip()
        if len(name) < 2:
            raise ValidationError("Please enter your name.")
        return name

    def clean_message(self):
        message = self.cleaned_data["message"].strip()
        if len(message) < 20:
            raise ValidationError("Please share at least 20 characters so I can scope the work.")
        return message
