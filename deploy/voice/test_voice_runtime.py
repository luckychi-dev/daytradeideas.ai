"""Focused checks for the deployed CPU renderer's concurrency boundary."""

import asyncio
from concurrent.futures import ThreadPoolExecutor
from threading import Event
import unittest

from fastapi import HTTPException
from starlette.responses import StreamingResponse
from voice_runtime import serialized_tts


class RuntimeGuardTests(unittest.TestCase):
    def test_parallel_generation_is_rejected_and_lock_released(self):
        started, release = Event(), Event()

        @serialized_tts
        def render():
            started.set()
            release.wait(timeout=5)
            return "audio"

        with ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(render)
            self.assertTrue(started.wait(timeout=2))
            try:
                with self.assertRaises(HTTPException) as error:
                    render()
                self.assertEqual(error.exception.status_code, 503)
            finally:
                release.set()
            self.assertEqual(future.result(timeout=2), "audio")
        self.assertEqual(render(), "audio")

    def test_exception_does_not_poison_later_requests(self):
        @serialized_tts
        def fail():
            raise ValueError("generation failed")

        @serialized_tts
        def succeed():
            return "audio"

        with self.assertRaises(ValueError):
            fail()
        self.assertEqual(succeed(), "audio")

    def test_stream_holds_lock_until_consumed(self):
        async def chunks():
            yield b"audio"

        @serialized_tts
        def stream():
            return StreamingResponse(chunks())

        response = stream()
        with self.assertRaises(HTTPException):
            stream()

        async def consume():
            return [chunk async for chunk in response.body_iterator]

        self.assertEqual(asyncio.run(consume()), [b"audio"])
        response = stream()
        asyncio.run(consume())


if __name__ == "__main__":
    unittest.main()
