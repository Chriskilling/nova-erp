# Contributing

Use Node 22.13+ on the 22.x line, npm 10 and Chrome. Follow the [local setup and regression commands](README.en.md). Keep changes focused and describe the business invariant or user task affected.

- Keep strict types. Put queries in services and domain mutations behind the command adapter. Check both permission and record visibility. Never edit persisted stock directly from a view.
- Add tests for success, rejection, duplicate submissions and rollback where applicable. Include both languages, keyboard operation and dark mode for UI changes.
- Use isolated browser contexts and fictional fixtures. Keep private backups, environment files and test recordings out of Git. Keep historical screenshots intact.
- Include commands run, observed results, limitations and selected screenshots with a review request. Do not publish a release or change licensing without owner authorization.
