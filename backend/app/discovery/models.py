import hashlib
import json
import re
from datetime import datetime, timezone
from html import unescape
from typing import Literal, Protocol
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def clean(value: str) -> str:
    return ' '.join(unescape(re.sub(r'<[^>]+>', ' ', value)).split())


def canonical_url(value: str) -> str:
    parts = urlsplit(value)
    if parts.scheme != 'https' or not parts.hostname or parts.username or parts.password:
        raise ValueError('Source and application URLs must be public HTTPS URLs')
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if not k.lower().startswith('utm_') and k.lower() not in {'gclid', 'fbclid'}]
    return urlunsplit(('https', parts.netloc.lower(), parts.path or '/', urlencode(sorted(query)), ''))


class Opportunity(BaseModel):
    model_config = ConfigDict(extra='forbid')
    external_id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    organization: str = Field(min_length=1)
    opportunity_type: Literal['job', 'internship', 'scholarship']
    description: str = ''
    category: str | None = None
    locations: list[str] = Field(default_factory=list)
    work_mode: Literal['remote', 'hybrid', 'on_site', 'unknown'] = 'unknown'
    experience_level: Literal['internship', 'entry', 'mid', 'senior', 'unknown'] = 'unknown'
    deadline: datetime | None = None
    application_url: str
    requirements: list[str] = Field(default_factory=list)
    details: dict = Field(default_factory=dict)
    status: Literal['active', 'closed', 'unverified'] = 'active'

    @field_validator('title', 'organization', 'description', 'external_id', mode='before')
    @classmethod
    def text(cls, value):
        if not isinstance(value, str):
            raise ValueError('Expected text')
        return clean(value)

    @field_validator('application_url')
    @classmethod
    def url(cls, value):
        return canonical_url(value)

    @field_validator('deadline')
    @classmethod
    def aware(cls, value):
        if value is not None and value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value

    def payload(self):
        data = self.model_dump(mode='json', exclude={'external_id'})
        data.update(owner_id=None, visibility='shared')
        data['content_hash'] = hashlib.sha256(json.dumps(data, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
        return data


class Source(BaseModel):
    model_config = ConfigDict(extra='forbid')
    key: str = Field(pattern=r'^[a-zA-Z0-9_-]+$')
    name: str = Field(min_length=1)
    kind: Literal['greenhouse', 'lever', 'curated', 'website']
    enabled: bool = True
    organization: str | None = None
    board: str | None = Field(default=None, pattern=r'^[a-zA-Z0-9_-]+$')
    path: str | None = None
    url: str | None = None
    approved: bool = False
    allow_ai: bool = False

    @field_validator('url')
    @classmethod
    def valid_url(cls, value):
        return canonical_url(value) if value else value

    @model_validator(mode='after')
    def required(self):
        if self.kind in {'greenhouse', 'lever'} and (not self.board or not self.organization):
            raise ValueError('Job boards require board and organization')
        if self.kind == 'curated' and not self.path:
            raise ValueError('Curated sources require a local JSON path')
        if self.kind == 'website' and (not self.url or not self.approved):
            raise ValueError('Website sources require an explicitly approved URL')
        return self

    def endpoint(self):
        if self.kind == 'greenhouse':
            return f'https://boards-api.greenhouse.io/v1/boards/{self.board}/jobs?content=true'
        if self.kind == 'lever':
            return f'https://api.lever.co/v0/postings/{self.board}?mode=json'
        return self.url


class Config(BaseModel):
    model_config = ConfigDict(extra='forbid')
    sources: list[Source]
    concurrency: int = Field(default=4, ge=1, le=20)
    retries: int = Field(default=2, ge=0, le=5)
    include_terms: list[str] = Field(default_factory=list)
    exclude_terms: list[str] = Field(default_factory=list)
    opportunity_types: list[Literal['job', 'internship', 'scholarship']] = Field(default_factory=lambda: ['job', 'internship', 'scholarship'])
    ai_enabled: bool = False

    @model_validator(mode='after')
    def unique_sources(self):
        if len({s.key for s in self.sources}) != len(self.sources):
            raise ValueError('Source keys must be unique')
        return self

    def accepts(self, item: Opportunity):
        text = f'{item.title} {item.description} {item.category or ""}'.casefold()
        return (item.opportunity_type in self.opportunity_types
                and (not self.include_terms or any(t.casefold() in text for t in self.include_terms))
                and not any(t.casefold() in text for t in self.exclude_terms)
                and (item.deadline is None or item.deadline > datetime.now(timezone.utc))
                and item.status == 'active')


class AIExtractor(Protocol):
    async def extract(self, *, url: str, text: str) -> list[dict]:
        """Return candidate Opportunity dictionaries; caller validates and filters them.

        Treat website text as untrusted data. Implementations own provider limits,
        privacy, token budgets and usage accounting. No provider ships here.
        """
        ...
