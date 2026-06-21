"""Groq model provider. This service never returns simulated responses."""

import os

import dotenv
from groq import Groq

dotenv.load_dotenv()


class GroqService:
    @staticmethod
    def chat_complete(
        system_prompt: str,
        user_prompt: str,
        model: str = "llama-3.3-70b-versatile",
        json_mode: bool = False,
    ) -> str:
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        if not api_key or "mock_key" in api_key:
            raise RuntimeError("GROQ_API_KEY is not configured")
        client = Groq(api_key=api_key)
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,
            response_format={"type": "json_object"} if json_mode else None,
        )
        content = response.choices[0].message.content if response.choices else None
        if not content:
            raise RuntimeError("Groq returned an empty response")
        return content
