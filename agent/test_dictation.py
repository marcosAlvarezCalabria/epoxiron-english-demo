from functools import partial
import json
import unittest

from agent.dictation import APP_NAME, DictationExtractor, create_app
from fastapi.testclient import TestClient
from google.adk.models.base_llm import BaseLlm
from google.adk.models.llm_response import LlmResponse
from google.genai import types


class FixtureModel(BaseLlm):
    async def generate_content_async(self, llm_request, stream=False):
        request = json.loads(llm_request.contents[-1].parts[0].text)
        if request["transcript"] == "Unreadable":
            yield LlmResponse(content=types.Content(role="model", parts=[types.Part(text="invalid JSON")]))
            return
        is_english = request["language"] == "en"
        result = {
            "customerName": "Kiteforge",
            "items": [{
                "description": "Vent cover" if is_english else "Rejilla",
                "quantity": 3,
                "color": "RAL 7016",
                "dimensions": "600 by 900 mm" if is_english else "600 por 900 mm",
            }],
        }
        yield LlmResponse(content=types.Content(role="model", parts=[types.Part(text=json.dumps(result))]))


class DictationServiceTest(unittest.TestCase):
    def test_extracts_with_real_adk_runner_and_default_fields(self):
        extractor = DictationExtractor(FixtureModel(model="fixture"))
        with TestClient(create_app(extractor, "test-bridge-token")) as client:
            for language, transcript, description in (
                ("en", "Kiteforge, 3 vent covers RAL 7016, 600 by 900 mm", "Vent cover"),
                ("es", "Kiteforge, 3 rejillas RAL 7016, 600 por 900 mm", "Rejilla"),
            ):
                with self.subTest(language=language):
                    response = client.post(
                        "/extract",
                        headers={"Authorization": "Bearer test-bridge-token"},
                        json={"transcript": transcript, "language": language, "currentDate": "2026-12-06"},
                    )
                    self.assertEqual(response.status_code, 200, response.text)
                    item = response.json()["items"][0]
                    self.assertEqual(item["description"], description)
                    self.assertEqual(item["texture"], "NORMAL")
                    self.assertIsNone(item["linearMeasure"])
            sessions = client.portal.call(partial(extractor.sessions.list_sessions, app_name=APP_NAME))
            self.assertEqual(sessions.sessions, [])

    def test_rejects_bad_auth_invalid_input_and_invalid_model_json(self):
        extractor = DictationExtractor(FixtureModel(model="fixture"))
        with TestClient(create_app(extractor, "test-bridge-token")) as client:
            request = {"transcript": "Unreadable", "language": "en", "currentDate": "2026-12-06"}
            headers = {"Authorization": "Bearer test-bridge-token"}
            self.assertEqual(client.post("/extract", json=request).status_code, 401)
            self.assertEqual(client.post("/extract", headers=headers, json={**request, "transcript": " "}).status_code, 400)
            self.assertEqual(client.post("/extract", headers=headers, json={**request, "language": "fr"}).status_code, 400)
            bad = client.post("/extract", headers=headers, json=request)
            self.assertEqual(bad.status_code, 422)
            self.assertNotIn(request["transcript"], bad.text)
