"""Discovery persistence using the existing privileged Supabase HTTP client."""
from datetime import datetime, timezone
from uuid import uuid4

from app.db.client import Supabase


class DiscoveryRepository:
    def __init__(self, db: Supabase):
        self.db = db

    async def request(self, table, method='GET', *, params=None, payload=None):
        try:
            response = await self.db.http.request(method,
                f'{self.db.settings.base_url}/rest/v1/{table}',
                headers={**self.db.admin_headers, 'Prefer': 'return=representation'},
                params=params, json=payload)
            response.raise_for_status()
            data = response.json()
            if not isinstance(data, list):
                raise ValueError
            return data
        except Exception:
            # No response bodies, credentials, or source content in operator errors.
            raise RuntimeError('Discovery database request failed') from None

    async def start_run(self):
        run_id = str(uuid4())
        await self.request('agent_runs', 'POST', payload={
            'id': run_id, 'agent_type': 'discovery', 'task_type': 'manual_ingestion',
            'status': 'running', 'started_at': datetime.now(timezone.utc).isoformat()})
        return run_id

    async def finish_run(self, run_id, summary):
        await self.request('agent_runs', 'PATCH', params={'id': f'eq.{run_id}'}, payload={
            'status': 'failed' if summary['errors'] else 'succeeded',
            'completed_at': datetime.now(timezone.utc).isoformat(), 'execution_summary': summary})

    async def save(self, source, item):
        identity = {'owner_id': 'is.null', 'source_key': f'eq.{source.key}',
                    'external_id': f'eq.{item.external_id}', 'limit': '1'}
        links = await self.request('opportunity_sources', params=identity)
        if links:
            rows = await self.request('opportunities', params={
                'id': f'eq.{links[0]["opportunity_id"]}', 'owner_id': 'is.null', 'visibility': 'eq.shared', 'limit': '1'})
            if not rows:
                raise RuntimeError('Discovery source has no shared opportunity')
        else:
            rows = await self.request('opportunities', params={
                'owner_id': 'is.null', 'visibility': 'eq.shared',
                'application_url': f'eq.{item.application_url}', 'order': 'created_at.asc', 'limit': '1'})
        data = item.payload()
        now = datetime.now(timezone.utc).isoformat()
        if rows:
            opportunity_id = rows[0]['id']
            changed = bool(links) and links[0].get('content_hash') != data['content_hash']
            # A newly encountered alias must not overwrite another source's catalog content.
            update = {**data, 'last_verified_at': now} if changed and links else {'last_verified_at': now}
            await self.request('opportunities', 'PATCH', params={
                'id': f'eq.{opportunity_id}', 'owner_id': 'is.null'}, payload=update)
            outcome = 'updated' if changed and links else 'unchanged' if links else 'deduplicated'
        else:
            opportunity_id = str(uuid4())
            await self.request('opportunities', 'POST', payload={
                **data, 'id': opportunity_id, 'last_verified_at': now})
            outcome = 'created'
        link_data = dict(opportunity_id=opportunity_id, owner_id=None,
                         source_type={'curated': 'manual', 'website': 'website'}.get(source.kind, 'api'),
                         source_name=source.name, source_key=source.key, external_id=item.external_id,
                         source_url=source.endpoint() or item.application_url,
                         content_hash=data['content_hash'], last_fetched_at=now, is_active=True)
        if links:
            await self.request('opportunity_sources', 'PATCH',
                               params={'id': f'eq.{links[0]["id"]}'}, payload=link_data)
        else:
            await self.request('opportunity_sources', 'POST', payload=link_data)
        return outcome
