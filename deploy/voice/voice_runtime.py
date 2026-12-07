"""Keep CPU speech inference serialized without blocking the HTTP event loop."""

from functools import wraps
from threading import Lock

from fastapi import HTTPException
from starlette.responses import StreamingResponse


generation_lock = Lock()


def serialized_tts(function):
    """Reject overload promptly; keep the shared clone/model state single-writer."""

    @wraps(function)
    def guarded(*args, **kwargs):
        if not generation_lock.acquire(blocking=False):
            raise HTTPException(503, "Speech renderer is busy. Please try again shortly.")
        release_here = True
        try:
            response = function(*args, **kwargs)
            if isinstance(response, StreamingResponse):
                original = response.body_iterator

                async def body():
                    try:
                        async for chunk in original:
                            yield chunk
                    finally:
                        generation_lock.release()

                response.body_iterator = body()
                release_here = False
            return response
        finally:
            if release_here:
                generation_lock.release()

    return guarded
