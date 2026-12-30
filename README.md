# Ali.codes (AliFlow)

Dark, high-contrast portfolio for full-stack web development and brand design. Django and PostgreSQL on the back end, a Three.js hero and GPU-friendly motion on the front end, deployed to Render.

## Folder tree

```
aliflow/
├── manage.py
├── requirements.txt · runtime.txt · Procfile · build.sh · render.yaml · .env.example
├── config/                      # project settings, URLs, WSGI, CSP middleware
│   ├── settings.py
│   ├── middleware.py            # Content-Security-Policy and Permissions-Policy
│   ├── urls.py
│   └── wsgi.py
├── portfolio/                   # the only app
│   ├── models.py                # Category, TechTag, Project, CaseStudyMetric, Testimonial, Inquiry
│   ├── forms.py                 # InquiryForm (validation shared by API and admin)
│   ├── services.py              # serializers, IP hashing, rate limiter, notification hook
│   ├── api.py                   # /api/projects/, /api/projects/<slug>/, /api/inquiries/
│   ├── views.py                 # index page and /healthz/
│   ├── urls.py · admin.py · apps.py · tests.py
│   ├── migrations/0001_initial.py
│   └── fixtures/projects.json   # seven projects, tags, categories and metrics
├── templates/
│   ├── base.html                # head, SEO, nav, footer, script loading
│   └── portfolio/index.html     # hero, showcase, case-study dialog, stack, process, contact
└── static/
    ├── css/tokens.css           # design tokens (colour, type, space, motion, focus)
    ├── css/site.css             # layout and components, mobile first
    ├── img/emblem.svg           # Ali.codes emblem
    └── js/
        ├── app.js               # interactions: reveal, tilt, magnetic, parallax, filter, dialog, form, sound
        └── hero.js              # Three.js hero, paused off screen, disposed on teardown
```

## Architecture

- **Back end:** Django 5.2 with clean JSON views (no DRF, to keep the dependency list short). Models use slugs, ordering, featured flags and SEO fields. Django Admin supports draft and publish states, inline metrics and inquiry triage.
- **API:** `GET /api/projects/` (filters: `category`, `tag`, `featured=1`), `GET /api/projects/<slug>/`, and `POST /api/inquiries/`. The inquiry endpoint has a honeypot field, a per-client hourly rate limit (keyed by a hash of the IP), validation with field-level errors (422), and a notification hook (email plus optional webhook). Failures in notifications are logged and never shown to the visitor.
- **Security:** environment-based secrets, CSRF on every write, a CSP that allows only same-origin assets plus the two CDNs the page uses, `Permissions-Policy`, secure cookies and HTTPS redirect outside debug mode, WhiteNoise for static files.
- **Front end:** semantic HTML, a `<dialog>` case-study drawer with native focus handling, and a filterable grid with `aria-pressed` buttons and a live count. Animations use only `transform` and `opacity`. Everything is off under `prefers-reduced-motion`. The 3D hero loads only on devices with WebGL that are not low-power or in data-saver mode. Otherwise a CSS gradient stands in.

## Local development

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # or export the variables yourself
export DJANGO_DEBUG=1           # SQLite is used when DATABASE_URL is not set
python manage.py migrate
python manage.py loaddata portfolio/fixtures/projects.json
python manage.py createsuperuser
python manage.py runserver
```

Open http://127.0.0.1:8000/ for the site and http://127.0.0.1:8000/admin/ for the admin.

Run the checks:

```bash
python manage.py check
python manage.py test portfolio
```

## Deploy to Render

1. Push this repository to GitHub.
2. In Render, create a Blueprint from `render.yaml`. It creates the web service `aliflow` and the PostgreSQL database `aliflow-db`, and generates `DJANGO_SECRET_KEY`.
3. Set `CONTACT_NOTIFY_EMAIL` (and `DJANGO_EMAIL_BACKEND` for a real mail provider) if you want enquiry emails. Set `INQUIRY_WEBHOOK_URL` for a webhook.
4. After the first deploy, load the seed data once from the Render shell: `python manage.py loaddata portfolio/fixtures/projects.json`. Do not add this to `build.sh`, because it would overwrite admin edits on every deploy.
5. Add your custom domain in Render and update `DJANGO_CSRF_TRUSTED_ORIGINS` if it is not the `onrender.com` hostname.

Render's free PostgreSQL instances are time-limited. Move the database to a paid plan before relying on it for enquiries.

## Verification checklist

- [ ] `python manage.py check --deploy` with `DJANGO_DEBUG` off shows only the intentional HSTS notes.
- [ ] `python manage.py test portfolio` passes (13 tests: API, validation, honeypot, rate limit, headers).
- [ ] `loaddata` loads the seven projects with categories, tags and metrics.
- [ ] HTML validates at validator.w3.org; no inline styles or scripts beyond the JSON data blocks.
- [ ] Lighthouse on mobile: CLS under 0.1, LCP under 2.5 s, accessibility 95 or higher.
- [ ] Keyboard: skip link, nav, filters, dialog (Esc closes, focus returns), form errors announced.
- [ ] Reduced motion: with the OS setting on, the hero canvas is hidden and reveal and tilt are off.
- [ ] Zero horizontal scroll at 320 px, 768 px and 1280 px.
- [ ] Admin: publish and unpublish actions work, and enquiries can be triaged.

## Project list

Qorvli · Joy2Buy · Flavours Pan-Asian Food · Awesome Design · MAli Studio AI · DRX Driving School · Sylhet Ride (see `portfolio/fixtures/projects.json`).
