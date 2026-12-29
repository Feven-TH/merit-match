# Merit Match backend foundation

This is the Supabase-backed foundation, replacing the previous SQLite prototype for new development. It assumes the nine-table migrations have already been applied.

## Setup

From the repository root, run the supplied creation script if you have not already copied these files. It refuses to replace non-empty files.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
cp -n .env.example .env
```

Edit .env with your own Supabase project URL, publishable key (or legacy anon key), and secret key (or legacy service_role key). These should come from your own Dashboard project API settings. Never commit or share the .env file. The privileged key is server-only.

```bash
python -m unittest discover -s tests -v
python -m uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000/docs. Execute GET /health/ready to check the backend's database connection. This verifies access to profiles, not every table or policy.

## Authenticated test

Create a confirmed email/password test user in your Supabase Authentication dashboard. In a second terminal with the same virtual environment active, run from backend:

```bash
python -m scripts.get_access_token
```

Paste the returned short-lived access token into Swagger's Authorize dialog (without the word Bearer). Do not share the token or paste it into a chat. Try GET /api/v1/auth/me, then PUT /api/v1/profile with your profile data, then GET or PATCH the profile.

Example request:

```json
{
  "full_name": "Example applicant",
  "country_of_residence": "Ethiopia",
  "career_stage": "student",
  "skills": ["Python", "SQL"],
  "preferences": {"target_roles": ["software engineer"], "opportunity_types": ["job", "scholarship"]}
}
```

PUT creates or replaces the profile. PATCH changes only supplied fields; the profile must exist.

## Design / limitations

Uses HTTPX against Supabase Auth and PostgREST, with one pooled HTTP client per application process. Each authenticated request asks Supabase Auth to validate the access token and retrieve the verified account ID. This supports both old and new signing schemes; later, asymmetric JWT/JWKS verification can remove this network round-trip if needed. Profile repository operations always derive owner from that ID and filter accordingly. Backend database writes use a privileged key because the migration policies deliberately prohibit direct client writes. Endpoints never accept arbitrary user IDs or expose raw upstream errors. Use localhost for development. Production deployment still needs rate limits, a reviewed CORS allowlist, operational monitoring, and validated schemas for nested JSONB profile fields.

Google/email provider sign-in configuration and frontend login UI are not implemented here. The backend accepts valid Supabase access tokens from configured providers. Manual discovery is implemented as described below; no AI provider is configured. Tests use an HTTP mock to verify request shape and isolation; a live Supabase smoke test remains necessary.


## Manual Discovery Agent

From `backend`, with the virtual environment active:

```bash
python -m app.discovery --config config/discovery.example.json --dry-run
python -m app.discovery --config config/discovery.json
```

Copy the example configuration to `config/discovery.json` and configure your sources.
The shipped configuration makes no network requests: example API/website sources
are disabled and the curated file is empty. Enable only the boards you intend to
import. Source keys are stable identities: retain them between runs. The CLI exits
with status 1 for invalid configuration, failed sources, invalid records or failed
writes, and prints a sanitized JSON summary. Successful records from a partial run
are retained. No scheduler or API endpoint is added.

- `greenhouse`: public Greenhouse board token plus organization; uses the public board jobs API.
- `lever`: public Lever site token plus organization; uses the public postings API.
- `curated`: local JSON array of scholarships; paths resolve relative to the configuration file.
- `website`: exact HTTPS URL with explicit `approved: true`; extracts JSON-LD `JobPosting`
  objects, including `@graph` and arrays. Approval means the operator has reviewed
  permission to fetch that URL. There is no crawling, browser execution or redirect
  following. For unstructured scholarship websites, review the content and use a
  curated import. Unsupported pages are reported as failed sources.

A minimal curated record is:

```json
{
  "external_id": "stable-award-id",
  "title": "Computer science scholarship",
  "organization": "Award provider",
  "opportunity_type": "scholarship",
  "application_url": "https://example.org/scholarship",
  "description": "Eligibility and award summary",
  "deadline": "2027-06-01T23:59:59Z"
}
```

Optional normalized fields include `category`, `locations` (string array),
`work_mode`, `experience_level`, `requirements` (string array) and `details` (object).
Missing experience/work mode remain `unknown`; adapters do not invent eligibility.
HTML is reduced to plain text. Tracking parameters and fragments are removed from
application URLs. `include_terms` and `exclude_terms` match case-insensitive
substrings in title, description and category. An empty include list accepts all
otherwise eligible listings; configure these lists for your technology and career
stage scope. Past deadlines and inactive records are filtered. Unknown deadlines
remain eligible. Dates without time zones are interpreted as UTC.

Live runs use the existing Supabase secret configuration and tables:
`opportunities`, `opportunity_sources` and `agent_runs`. Source key plus external ID
provides repeat-run identity; exact canonical application URL deduplicates new
source identities against the shared catalog. Private opportunities are never
matched. Distinct application URLs are intentionally not merged by fuzzy title
matching. Stable content hashes avoid changing catalog content on unchanged
fetches; the existing database trigger owns revisions. A newly encountered alias
links to the existing opportunity without replacing its content; a subsequent
content change from an existing linked source updates the catalog. Missing listings
and source failures never automatically close catalog entries.

Run only **one live CLI writer at a time**. The existing schema has no unique
canonical URL constraint or transactional ingestion RPC, so overlapping writers
can create duplicates. Opportunity and source writes are separate requests;
retrying after a failed source-link write recovers the opportunity by URL.
Database writes are not automatically retried after ambiguous network failures;
rerun the command to reconcile them. No migrations are needed or applied.

Dry-run performs no database access and needs no Supabase credentials. Its counts
preview normalization, filtering and within-batch deduplication; `created` means a
unique candidate in this preview, not a prediction against the live catalog.

Source HTTP requests use bounded concurrency, a 30-second request timeout, a 5 MB
response limit and bounded exponential retries for transport errors, HTTP 429 and
transient 5xx responses. Private/nonpublic DNS targets and redirects are rejected.
Source configuration is trusted operator input; hostname checks are not a
DNS-pinning defense against malicious DNS rebinding.

AI extraction is disabled by default. `AIExtractor` is an injectable async protocol,
invoked only for approved websites with no supported JSON-LD, global `ai_enabled`
and source `allow_ai` both true, and an injected extractor. Its output goes through
the same validation and filters. The CLI has no provider and rejects AI enablement;
there are no model calls or costs in the shipped implementation.
