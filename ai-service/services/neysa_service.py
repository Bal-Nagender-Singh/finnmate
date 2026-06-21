"""
NeysaService — Wraps the three Neysa hackathon OpenAI-compatible endpoints:
  - DeepSeek V4 Flash  (1M context)  → data-heavy / synthesis agents
  - Gemma 4 26B-A4B    (256K)        → reasoning / scoring / valuation agents
  - Qwen 3.6 27B       (256K)        → structured JSON / peer / event agents

Falls back to GroqService on any network / API error.
"""

import os
import json
import re
from typing import Optional, AsyncGenerator
import dotenv

dotenv.load_dotenv()

# ── Model registry ────────────────────────────────────────────────────────────
NEYSA_MODELS = {
    "deepseek": {
        "base_url": "https://neysa-deepseek-v4-flash.pipeshift.com/v1",
        "model_id": "deepseek-v4-flash",
        # DeepSeek uses {"thinking": False} to disable reasoning
        "thinking_key": "thinking",
        "context": "1M",
        "label": "DeepSeek V4 Flash",
    },
    "gemma": {
        "base_url": "https://neysa-gemma-26b-a4b.pipeshift.com/v1",
        "model_id": "gemma-4-26b-a4b-it",
        # Gemma/Qwen use {"enable_thinking": False}
        "thinking_key": "enable_thinking",
        "context": "256K",
        "label": "Gemma 4 26B-A4B",
    },
    "qwen": {
        "base_url": "https://neysa-qwen3-6-27b.pipeshift.com/v1",
        "model_id": "qwen3.6-27b",
        "thinking_key": "enable_thinking",
        "context": "256K",
        "label": "Qwen 3.6 27B",
    },
}


def _get_openai_client(model_key: str):
    """Create an OpenAI-compatible client pointed at the chosen Neysa endpoint."""
    try:
        from openai import OpenAI
    except ImportError:
        raise ImportError("openai package is required. Run: pip install openai>=1.0.0")

    api_key = os.getenv("NEYSA_API_KEY", "").strip()
    if not api_key or api_key.startswith("psai_YOUR"):
        return None, None

    cfg = NEYSA_MODELS.get(model_key, NEYSA_MODELS["deepseek"])
    client = OpenAI(base_url=cfg["base_url"], api_key=api_key)
    return client, cfg


class NeysaService:
    """Unified service for calling any of the three Neysa inference models."""

    @staticmethod
    def chat_complete(
        system_prompt: str,
        user_prompt: str,
        model: str = "deepseek",
        json_mode: bool = False,
        temperature: float = 0.2,
        max_tokens: int = 2048,
    ) -> str:
        """
        Non-streaming chat completion.

        Args:
            system_prompt: System/persona instruction.
            user_prompt:   User turn content.
            model:         One of 'deepseek', 'gemma', 'qwen'.
            json_mode:     If True, instructs model to return valid JSON.
            temperature:   Sampling temperature (0 = deterministic).
            max_tokens:    Max tokens to generate.

        Returns:
            The assistant response as a string. Falls back to GroqService on error.
        """
        grounding_contract = (
            "\n\nGLOBAL CORRECTNESS CONTRACT: Follow the user's exact task. For financial facts, numbers, dates, "
            "events, peers, and company claims, use only evidence explicitly supplied in the request. Never replace "
            "missing data with typical, estimated, remembered, example, or placeholder values. Clearly mark "
            "insufficient evidence. Do not present JSON schema examples as real results."
        )
        system_prompt = system_prompt + grounding_contract
        api_key = os.getenv("NEYSA_API_KEY", "").strip()
        if not api_key or api_key.startswith("psai_YOUR"):
            print(f"NEYSA_API_KEY not set; trying Groq for model={model}.")
            return NeysaService._groq_fallback(system_prompt, user_prompt, json_mode)

        cfg = NEYSA_MODELS.get(model, NEYSA_MODELS["deepseek"])

        # Build thinking-off kwargs
        thinking_off = {cfg["thinking_key"]: False}

        try:
            from openai import OpenAI
            client = OpenAI(base_url=cfg["base_url"], api_key=api_key)

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            kwargs: dict = dict(
                model=cfg["model_id"],
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                stream=False,
                extra_body={"chat_template_kwargs": thinking_off},
            )

            if json_mode:
                kwargs["response_format"] = {"type": "json_object"}

            print(f"Neysa [{cfg['label']}]: calling chat completion...")
            resp = client.chat.completions.create(**kwargs)
            content = resp.choices[0].message.content or ""
            print(f"Neysa [{cfg['label']}]: response received ({len(content)} chars)")
            return content

        except Exception as e:
            print(f"Neysa [{cfg.get('label', model)}] failed: {e}. Trying Groq.")
            return NeysaService._groq_fallback(system_prompt, user_prompt, json_mode)

    @staticmethod
    async def stream_complete(
        system_prompt: str,
        user_prompt: str,
        model: str = "deepseek",
        max_tokens: int = 2048,
        temperature: float = 0.3,
    ) -> AsyncGenerator[str, None]:
        """
        Async streaming generator. Yields text delta chunks for SSE.

        Usage:
            async for chunk in NeysaService.stream_complete(...):
                yield f"data: {chunk}\\n\\n"
        """
        api_key = os.getenv("NEYSA_API_KEY", "").strip()
        if not api_key or api_key.startswith("psai_YOUR"):
            # Fallback: yield entire groq response as single chunk
            result = NeysaService._groq_fallback(system_prompt, user_prompt, False)
            for word in result.split(" "):
                yield word + " "
            return

        cfg = NEYSA_MODELS.get(model, NEYSA_MODELS["deepseek"])
        thinking_off = {cfg["thinking_key"]: False}

        try:
            from openai import AsyncOpenAI
            async_client = AsyncOpenAI(base_url=cfg["base_url"], api_key=api_key)

            stream = await async_client.chat.completions.create(
                model=cfg["model_id"],
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=temperature,
                max_tokens=max_tokens,
                stream=True,
                extra_body={
                    "chat_template_kwargs": thinking_off,
                    "stream_options": {"include_usage": True},
                },
            )

            async for chunk in stream:
                delta = chunk.choices[0].delta.content if chunk.choices else None
                if delta:
                    yield delta

        except Exception as e:
            print(f"Neysa stream failed: {e}. Trying Groq as a single chunk.")
            result = NeysaService._groq_fallback(system_prompt, user_prompt, False)
            yield result

    @staticmethod
    def _groq_fallback(system_prompt: str, user_prompt: str, json_mode: bool) -> str:
        """Delegate to GroqService when Neysa is unavailable."""
        try:
            from services.groq_service import GroqService
            return GroqService.chat_complete(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                json_mode=json_mode,
            )
        except Exception as e:
            print(f"Groq fallback also failed: {e}")
            if json_mode:
                return json.dumps({"error": "All LLM providers unavailable."})
            return "Analysis unavailable — all LLM providers are currently unreachable."
