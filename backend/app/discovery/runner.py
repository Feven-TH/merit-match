import asyncio
from pathlib import Path

from .adapters import Fetcher, candidates, job
from .models import Config, Opportunity


async def discover(config: Config, fetcher: Fetcher, *, base: Path, repository=None, ai=None):
    """Fetch concurrently, persist serially. A missing repository is a write-free preview."""
    if config.ai_enabled and ai is None:
        raise ValueError('AI enabled but no extractor was injected')
    summary = dict(dry_run=repository is None, sources=0, accepted=0, filtered=0,
                   created=0, updated=0, unchanged=0, deduplicated=0, invalid=0, errors=[])
    run_id = await repository.start_run() if repository else None
    seen = set()
    preview_urls = set()

    async def load(source):
        try:
            return source, await candidates(source, fetcher, base, ai, config.ai_enabled), None
        except Exception:
            return source, [], 'Source fetch or extraction failed'

    # Limit entire source tasks as well as individual HTTP requests.
    gate = asyncio.Semaphore(config.concurrency)

    async def bounded(source):
        async with gate:
            return await load(source)

    try:
        results = await asyncio.gather(*(bounded(s) for s in config.sources if s.enabled))
        for source, rows, error in results:
            summary['sources'] += 1
            if error:
                summary['errors'].append({'source': source.key, 'error': error})
                continue
            for row in rows:
                try:
                    if source.kind in {'greenhouse', 'lever'}:
                        row = job(source, row)
                    item = Opportunity.model_validate(row)
                    if source.kind == 'curated' and item.opportunity_type != 'scholarship':
                        raise ValueError('Curated imports are scholarships')
                except Exception:
                    summary['invalid'] += 1
                    summary['errors'].append({'source': source.key, 'error': 'Invalid listing'})
                    continue
                if not config.accepts(item):
                    summary['filtered'] += 1
                    continue
                identity = (source.key, item.external_id)
                if identity in seen:
                    summary['deduplicated'] += 1
                    continue
                summary['accepted'] += 1
                if repository is None:
                    outcome = 'deduplicated' if item.application_url in preview_urls else 'created'
                    preview_urls.add(item.application_url)
                else:
                    try:
                        outcome = await repository.save(source, item)
                    except Exception:
                        summary['errors'].append({'source': source.key, 'error': 'Listing persistence failed'})
                        continue
                seen.add(identity)
                summary[outcome] += 1
    except BaseException:
        summary['errors'].append({'error': 'Run interrupted'})
        raise
    finally:
        if repository:
            await repository.finish_run(run_id, summary)
    return summary
