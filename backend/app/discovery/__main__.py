"""Run with: python -m app.discovery --config config/discovery.json --dry-run."""
import argparse
import asyncio
import json
from pathlib import Path

import httpx

from app.core.config import Settings
from app.db.client import Supabase
from app.repositories.discovery import DiscoveryRepository
from .adapters import Fetcher
from .models import Config
from .runner import discover


async def run(args):
    path = Path(args.config).resolve()
    config = Config.model_validate_json(path.read_text())
    # Explicit injection is required for AI; the CLI never initializes a provider.
    if config.ai_enabled:
        raise ValueError('CLI does not configure an AI provider; set ai_enabled to false')
    async with httpx.AsyncClient(trust_env=False, limits=httpx.Limits(max_connections=config.concurrency)) as http:
        repository = None if args.dry_run else DiscoveryRepository(Supabase(Settings(), http))
        return await discover(config, Fetcher(http, config.concurrency, config.retries),
                              base=path.parent, repository=repository)


def main():
    parser = argparse.ArgumentParser(description='Manual discovery. Run only one writer at a time.')
    parser.add_argument('--config', required=True)
    parser.add_argument('--dry-run', action='store_true', help='Preview without database access or credentials')
    args = parser.parse_args()
    try:
        summary = asyncio.run(run(args))
    except Exception:
        # Validation errors can contain the original input, including sensitive URLs.
        print(json.dumps({'error': 'Discovery failed; check configuration and service availability'}))
        return 1
    print(json.dumps(summary, indent=2))
    return 1 if summary['errors'] else 0


if __name__ == '__main__':
    raise SystemExit(main())
