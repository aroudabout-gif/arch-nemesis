"""Request signing shared with the website (src/lib/bot-auth.server.ts). Keep the two in step.

signature = hex(HMAC-SHA256(secret, "timestamp\\nnonce\\nMETHOD\\npath\\nsha256hex(body)"))
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import time


def sign(secret: str, timestamp: str, nonce: str, method: str, path: str, body: bytes) -> str:
    message = "\n".join([timestamp, nonce, method.upper(), path, hashlib.sha256(body).hexdigest()])
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()


def signed_headers(secret: str, method: str, path: str, body: bytes) -> dict[str, str]:
    """Headers for one request. The nonce is single use: the website refuses a repeated one."""
    timestamp = str(int(time.time()))
    nonce = secrets.token_urlsafe(24)
    return {
        "Content-Type": "application/json",
        "X-AN-Timestamp": timestamp,
        "X-AN-Nonce": nonce,
        "X-AN-Signature": sign(secret, timestamp, nonce, method, path, body),
    }
