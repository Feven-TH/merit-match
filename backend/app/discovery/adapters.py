import asyncio
import ipaddress
import json
import re
import socket
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

import httpx

from .models import AIExtractor, Source


async def public_url(url: str):
    """Reject local/private targets, including hostnames resolving to private IPs."""
    host = urlsplit(url).hostname
    addresses = await asyncio.get_running_loop().getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    if not addresses or any(not ipaddress.ip_address(a[4][0]).is_global for a in addresses):
        raise ValueError('Source host must resolve to public addresses')


class Fetcher:
    def __init__(self, http: httpx.AsyncClient, concurrency=4, retries=2, validate_host=public_url):
        self.http = http
        self.semaphore = asyncio.Semaphore(concurrency)
        self.retries = retries
        self.validate_host = validate_host

    async def get(self, url):
        await self.validate_host(url)
        for attempt in range(self.retries + 1):
            try:
                async with self.semaphore:
                    # Redirects are deliberately disabled: approval covers the exact source URL.
                    async with self.http.stream('GET', url, follow_redirects=False, timeout=30) as response:
                        response.raise_for_status()
                        chunks = []
                        size = 0
                        async for chunk in response.aiter_bytes():
                            size += len(chunk)
                            if size > 5_000_000:
                                raise ValueError('Source exceeds 5 MB limit')
                            chunks.append(chunk)
                        return b''.join(chunks).decode('utf-8')
            except (httpx.TransportError, httpx.HTTPStatusError) as error:
                retryable = not isinstance(error, httpx.HTTPStatusError) or error.response.status_code in {429, 500, 502, 503, 504}
                if not retryable or attempt == self.retries:
                    raise
                await asyncio.sleep(min(0.25 * 2**attempt, 4))


class StructuredHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.capture = False
        self.parts = []
        self.documents = []

    def handle_starttag(self, tag, attrs):
        if tag == 'script' and dict(attrs).get('type', '').lower() == 'application/ld+json':
            self.capture = True
            self.parts = []

    def handle_data(self, data):
        if self.capture:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag == 'script' and self.capture:
            self.capture = False
            try:
                self.documents.append(json.loads(''.join(self.parts)))
            except ValueError:
                pass


def nodes(value):
    if isinstance(value, list):
        for item in value:
            yield from nodes(item)
    elif isinstance(value, dict):
        yield value
        if '@graph' in value:
            yield from nodes(value['@graph'])


def job(source, row):
    if source.kind == 'greenhouse':
        title = row['title']
        return dict(external_id=str(row['id']), title=title, organization=source.organization,
                    description=row.get('content', ''), application_url=row['absolute_url'],
                    locations=[row['location']['name']] if row.get('location', {}).get('name') else [],
                    opportunity_type='internship' if re.search(r'\bintern(?:ship)?s?\b', title, re.I) else 'job')
    title = row['text']
    categories = row.get('categories') or {}
    return dict(external_id=str(row['id']), title=title, organization=source.organization,
                description=row.get('descriptionPlain') or row.get('description', ''),
                application_url=row.get('applyUrl') or row['hostedUrl'],
                locations=[categories['location']] if categories.get('location') else [],
                work_mode={'remote': 'remote', 'hybrid': 'hybrid', 'on-site': 'on_site'}.get(row.get('workplaceType'), 'unknown'),
                opportunity_type='internship' if re.search(r'\bintern(?:ship)?s?\b', title, re.I) else 'job')


async def candidates(source: Source, fetcher: Fetcher, base: Path, ai: AIExtractor | None, ai_enabled: bool):
    if source.kind == 'curated':
        path = (base / source.path).resolve()
        data = json.loads(path.read_text())
        if not isinstance(data, list):
            raise ValueError('Curated JSON must be an array')
        return data
    body = await fetcher.get(source.endpoint())
    if source.kind in {'lever', 'greenhouse'}:
        data = json.loads(body)
        rows = data['jobs'] if source.kind == 'greenhouse' else data
        if not isinstance(rows, list):
            raise ValueError('Job API must return an array')
        # Defer per-record conversion so a malformed record does not discard its siblings.
        return rows
    parser = StructuredHTML()
    parser.feed(body)
    result = []
    for document in parser.documents:
        for item in nodes(document):
            if item.get('@type') != 'JobPosting':
                continue
            org = item.get('hiringOrganization') or {}
            org = org.get('name') if isinstance(org, dict) else org
            identifier = item.get('identifier')
            identifier = identifier.get('value') if isinstance(identifier, dict) else identifier
            result.append(dict(external_id=str(identifier or item.get('url') or source.url),
                title=item.get('title'), organization=org or source.organization,
                opportunity_type='job', description=item.get('description', ''),
                deadline=item.get('validThrough'), application_url=item.get('url') or source.url))
    if not result and ai_enabled and source.allow_ai and ai is not None:
        result = await ai.extract(url=source.url, text=body)
    if not result:
        raise ValueError('No supported structured listings; use a curated import or configured extractor')
    return result
