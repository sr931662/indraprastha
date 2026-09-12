"""Pydantic schemas.

Two conventions live side by side and that is deliberate:

* `schemas/public.py` serialises camelCase, matching `client/src/types/index.ts`
  exactly, so the React app's mock adapter can be swapped for HTTP unchanged.
* every other module stays snake_case, matching the ORM, because the admin
  console is written against the domain rather than the marketing site.
"""
