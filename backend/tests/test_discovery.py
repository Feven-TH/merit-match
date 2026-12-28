import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch
import httpx
from pydantic import ValidationError
from app.core.config import Settings
from app.db.client import Supabase
from app.discovery.adapters import Fetcher, public_url
from app.discovery.models import Config, Opportunity, Source
from app.discovery.runner import discover
from app.repositories.discovery import DiscoveryRepository

ITEM = dict(external_id='1', title='Software scholarship', organization='University',
            opportunity_type='scholarship', application_url='https://example.org/apply?utm_source=test',
            description='<p>Computer science &amp; technology</p>')

class DiscoveryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.tables = {'opportunities': [], 'opportunity_sources': [], 'agent_runs': []}
        self.fail_link = False
        self.db_calls = []
        self.attempts = 0
        self.http = httpx.AsyncClient(transport=httpx.MockTransport(self.remote))
        self.addAsyncCleanup(self.http.aclose)
        settings = Settings(supabase_url='https://db.example.org', supabase_publishable_key='public', supabase_secret_key='secret')
        self.repo = DiscoveryRepository(Supabase(settings, self.http))
        self.fetcher = Fetcher(self.http, retries=1, validate_host=AsyncMock())

    def remote(self, request):
        if request.url.host != 'db.example.org':
            self.assertNotIn('apikey', request.headers)
            self.attempts += 1
            if request.url.host == 'api.lever.co':
                return httpx.Response(200, json=[{'id': 'l1', 'text': 'Software intern', 'hostedUrl': 'https://jobs.example.org/lever'}])
            if request.url.host == 'boards-api.greenhouse.io':
                return httpx.Response(200, json={'jobs': [{'id': 1, 'title': 'Software engineer', 'absolute_url': 'https://jobs.example.org/greenhouse', 'content': '<b>Python</b>'}, {'id': 2}]})
            if request.url.path == '/retry' and self.attempts == 1:
                return httpx.Response(503)
            if request.url.path == '/bad':
                return httpx.Response(403)
            if request.url.path == '/redirect':
                return httpx.Response(302, headers={'Location': 'http://127.0.0.1'})
            return httpx.Response(200, text='<script type="application/ld+json">' + json.dumps({
                '@graph': [{'@type': 'JobPosting', 'title': 'Software engineer',
                'hiringOrganization': {'name': 'Company'}, 'url': 'https://jobs.example.org/website'}]}) + '</script>')
        self.db_calls.append(request)
        self.assertEqual(request.headers['apikey'], 'secret')
        table = request.url.path.split('/')[-1]
        rows = self.tables[table]
        filtered = list(rows)
        for key, value in request.url.params.items():
            if key in {'limit', 'order'}:
                continue
            filtered = [row for row in filtered if (row.get(key) is None if value == 'is.null' else str(row.get(key)) == value.removeprefix('eq.'))]
        if request.method == 'POST':
            if table == 'opportunity_sources' and self.fail_link:
                return httpx.Response(503)
            row = json.loads(request.content)
            row.setdefault('id', str(len(rows) + 1))
            rows.append(row)
            return httpx.Response(201, json=[row])
        if request.method == 'PATCH':
            for row in filtered:
                row.update(json.loads(request.content))
        return httpx.Response(200, json=filtered[:int(request.url.params.get('limit', 1000))])

    def curated(self, rows, key='curated'):
        path = f'{key}.json'
        (self.base / path).write_text(json.dumps(rows))
        return Source(key=key, name='Scholarships', kind='curated', path=path)

    async def run_sources(self, sources, **kwargs):
        return await discover(Config(sources=sources, **kwargs), self.fetcher, base=self.base, repository=self.repo)

    async def test_ingestion_change_detection_and_deduplication(self):
        source = self.curated([ITEM, ITEM])
        first = await self.run_sources([source])
        self.assertEqual((first['created'], first['deduplicated']), (1, 1))
        self.assertEqual((await self.run_sources([source]))['unchanged'], 1)
        self.curated([{**ITEM, 'title': 'Updated software scholarship'}])
        self.assertEqual((await self.run_sources([source]))['updated'], 1)
        alias = self.curated([{**ITEM, 'external_id': 'other'}], key='alias')
        self.assertEqual((await self.run_sources([alias]))['deduplicated'], 1)
        self.assertEqual((await self.run_sources([alias]))['unchanged'], 1)
        self.assertEqual(len(self.tables['opportunities']), 1)
        self.assertEqual(len(self.tables['opportunity_sources']), 2)
        self.assertEqual(self.tables['opportunities'][0]['title'], 'Updated software scholarship')
        self.assertEqual(self.tables['opportunities'][0]['application_url'], 'https://example.org/apply')

    async def test_dry_run_no_database_access(self):
        result = await discover(Config(sources=[self.curated([ITEM, ITEM])]), self.fetcher, base=self.base)
        self.assertTrue(result['dry_run'])
        self.assertEqual(result['created'], 1)
        self.assertEqual(self.db_calls, [])

    async def test_adapters_and_malformed_record_isolation(self):
        sources = [Source(key=kind, name=kind, kind=kind, board='example', organization='Example') for kind in ['greenhouse', 'lever']]
        result = await self.run_sources(sources)
        self.assertEqual(result['created'], 2)
        self.assertEqual(result['invalid'], 1)
        self.assertEqual(self.tables['agent_runs'][0]['status'], 'failed')
        self.assertEqual(self.tables['opportunities'][1]['opportunity_type'], 'internship')

    async def test_filter_and_deadline(self):
        source = self.curated([ITEM, {**ITEM, 'external_id': '2', 'title': 'Senior software scholarship'},
                               {**ITEM, 'external_id': '3', 'deadline': '2020-01-01T00:00:00Z'}])
        result = await self.run_sources([source], include_terms=['software'], exclude_terms=['senior'])
        self.assertEqual((result['created'], result['filtered']), (1, 2))

    async def test_failure_isolation_and_no_false_closure(self):
        source = self.curated([ITEM])
        await self.run_sources([source])
        failing = Source(key='failure', name='Website', kind='website', url='https://public.example.org/bad', approved=True)
        result = await self.run_sources([failing, source])
        self.assertEqual(len(result['errors']), 1)
        self.assertEqual(result['unchanged'], 1)
        self.assertEqual(self.tables['opportunities'][0]['status'], 'active')

    async def test_retry_and_website(self):
        source = Source(key='web', name='Website', kind='website', url='https://public.example.org/retry', approved=True)
        with patch('app.discovery.adapters.asyncio.sleep', new=AsyncMock()):
            result = await self.run_sources([source])
        self.assertEqual(self.attempts, 2)
        self.assertEqual(result['created'], 1)

    async def test_nonretryable_and_redirect_rejected(self):
        for path in ['bad', 'redirect']:
            self.attempts = 0
            with self.assertRaises(httpx.HTTPStatusError):
                await self.fetcher.get(f'https://public.example.org/{path}')
            self.assertEqual(self.attempts, 1)

    async def test_recover_after_partial_write(self):
        source = self.curated([ITEM])
        self.fail_link = True
        self.assertEqual(len((await self.run_sources([source]))['errors']), 1)
        self.fail_link = False
        await self.run_sources([source])
        self.assertEqual(len(self.tables['opportunities']), 1)
        self.assertEqual(len(self.tables['opportunity_sources']), 1)

    async def test_ai_disabled_and_explicit_injection(self):
        ai = AsyncMock()
        source = Source(key='web', name='Website', kind='website', url='https://public.example.org', approved=True, allow_ai=True)
        result = await discover(Config(sources=[source]), self.fetcher, base=self.base, ai=ai)
        self.assertEqual(result['created'], 1)
        ai.extract.assert_not_called()
        with self.assertRaises(ValueError):
            await discover(Config(sources=[source], ai_enabled=True), self.fetcher, base=self.base)

    async def test_private_address_rejected(self):
        with patch('socket.getaddrinfo', return_value=[(2, 1, 6, '', ('127.0.0.1', 443))]):
            with self.assertRaises(ValueError):
                await public_url('https://public.example.org')

    def test_validation_and_hash(self):
        item = Opportunity.model_validate(ITEM)
        self.assertEqual(item.payload()['content_hash'], Opportunity.model_validate({**ITEM, 'external_id': '2'}).payload()['content_hash'])
        with self.assertRaises(ValidationError):
            Opportunity.model_validate({**ITEM, 'application_url': 'file:///etc/passwd'})
        with self.assertRaises(ValidationError):
            Source(key='web', name='Website', kind='website', url='https://example.org')
        with self.assertRaises(ValidationError):
            Config(sources=[self.curated([ITEM]), self.curated([ITEM])])

    async def test_bounded_http_concurrency(self):
        import asyncio
        active = 0
        peak = 0
        async def remote(request):
            nonlocal active, peak
            active += 1
            peak = max(peak, active)
            await asyncio.sleep(0.01)
            active -= 1
            return httpx.Response(200, text='ok')
        async with httpx.AsyncClient(transport=httpx.MockTransport(remote)) as http:
            fetcher = Fetcher(http, concurrency=2, validate_host=AsyncMock())
            await asyncio.gather(*(fetcher.get(f'https://example.org/{i}') for i in range(8)))
        self.assertEqual(peak, 2)

    async def test_transport_retry_exhaustion(self):
        remote = AsyncMock(side_effect=httpx.ConnectError('sensitive diagnostic'))
        async with httpx.AsyncClient(transport=httpx.MockTransport(remote)) as http:
            fetcher = Fetcher(http, retries=2, validate_host=AsyncMock())
            with patch('app.discovery.adapters.asyncio.sleep', new=AsyncMock()):
                with self.assertRaises(httpx.ConnectError):
                    await fetcher.get('https://example.org')
        self.assertEqual(remote.call_count, 3)

    async def test_selective_ai_fallback_and_output_validation(self):
        self.fetcher.get = AsyncMock(return_value='<p>Unstructured scholarship listing</p>')
        ai = AsyncMock()
        ai.extract.return_value = [ITEM, {**ITEM, 'title': None}]
        source = Source(key='web', name='Website', kind='website', url='https://public.example.org', approved=True, allow_ai=True)
        disabled = await discover(Config(sources=[source]), self.fetcher, base=self.base, ai=ai)
        self.assertEqual(len(disabled['errors']), 1)
        ai.extract.assert_not_called()
        enabled = await discover(Config(sources=[source], ai_enabled=True), self.fetcher, base=self.base, ai=ai)
        self.assertEqual(enabled['created'], 1)
        self.assertEqual(enabled['invalid'], 1)
        ai.extract.assert_awaited_once()
