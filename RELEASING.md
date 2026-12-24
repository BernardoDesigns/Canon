# Releasing

Same rubric as Atelier. Every version gets two write-ups: the technical one in `CHANGELOG.md` and a plain-English one in the README. A release isn't ready until both exist.

## Version numbers

[Semantic Versioning](https://semver.org/spec/v2.0.0.html), with one rule for the prototype phase:

- **0.x while the repo is private.** Each minor (0.2.0, 0.3.0...) is one plan phase or one finished surface. A patch (0.2.1) is a fix.
- **1.0.0 is the public launch:** the hosted demo is live and the repo goes public.
- **After 1.0.0:** a major version means a breaking change to a contract people build on (the wiki frontmatter, the schema rules in `docs/wiki-schema.md`, the responder's answer shape, or the engine CLI). A minor adds a capability. A patch fixes one.

Rough map from the plan: 0.2.0 engine, 0.3.0 app shell, 0.4.0 to 0.7.0 the four surfaces, 0.8.0 demo mode and auth gate, 1.0.0 launch, 1.1.0 local models.

## Checklist

1. **CHANGELOG.md:** move the `[Unreleased]` entries under a new `## [x.y.z] - YYYY-MM-DD` heading, with a one-paragraph summary, and add the link at the bottom.
2. **README release notes:** add an entry at the top of the `## Release notes` section, newest first, in this shape:

   ```
   **[x.y.z](https://github.com/BernardoDesigns/canon/releases/tag/vx.y.z), Month D, YYYY: a short title**

   A few sentences for a non-technical reader: what changed and why it matters.
   ```

   Write it for someone who has never opened a terminal. Say what the system can now do, not which files changed. No file names, flags or jargon, and no em dashes. If a technical term is unavoidable, explain it in the same sentence.
3. **Release notes for GitHub:** the release body can reuse the README entry plus the CHANGELOG detail.
4. **Checks:** run every suite, including `bash tests/release-notes/check.sh`, which fails if any CHANGELOG version is missing its README entry or the newest one isn't first.
5. **Tag:** only after the owner says go. Annotated tag on the merge commit, pushed, then publish the GitHub release.
