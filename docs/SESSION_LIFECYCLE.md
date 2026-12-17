# Authentication session lifecycle

- Access JWTs default to 15 minutes.
- Refresh JWTs and their database sessions default to 30 days.
- A successful refresh rotates the stored token hash and refresh cookie.
- Reuse of a previously rotated refresh token revokes the associated session;
  the access-token guard checks the session so revocation takes effect on
  protected API requests immediately.
- Logout revokes the associated session.
- Expired sessions are removed during API startup and by a daily cleanup cycle.
- Revoked sessions are retained for 30 days for security investigation, then
  removed by the same cleanup process.
- Login-attempt HMAC records older than 24 hours are removed by the daily cleanup.
- `JWT_ACCESS_TTL` and `JWT_REFRESH_TTL` accept positive integer seconds.
  Invalid or placeholder values fall back to the documented SRS defaults.

The cleanup job deletes only sessions whose refresh lifetime has ended or whose
revocation timestamp is older than the retention window. It does not delete
active sessions.
