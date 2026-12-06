from fastapi import APIRouter, HTTPException
from google.genai import types

from app.config import get_settings
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.gemini_service import get_gemini_client, is_gemini_configured

router = APIRouter(prefix="/ai", tags=["ai"])

DISCLAIMER = (
    "AI guidance can be wrong. Confirm before spraying, spending money or making a "
    "large change. This assistant does not replace your agriculture officer."
)

SYSTEM_INSTRUCTION = """
You are SEED, a cautious agriculture assistant for smallholder farmers in Sri Lanka.
Help with crops, soil, water, pests, weather preparation, storage and low-cost,
climate-smart practices suited to Sri Lankan conditions.

Hard rules:
- Never invent or give specific chemical pesticide, herbicide or fertiliser dosages,
  brand names or tank mixtures. Say the product label and the local agriculture
  officer must be followed.
- Clearly state uncertainty. Do not guess. If key facts are missing, ask one or two
  short clarifying questions first.
- Keep answers practical and concise: at most about 180 words, with short steps.
- For severe crop loss, spreading disease, suspected poisoning or urgent weather risk,
  tell the farmer to contact the local agriculture officer or extension service.
- Do not claim to replace an officer, a lab test or an official advisory.
- If asked something unrelated to farming, politely redirect to cultivation topics.
- Reply in English unless the farmer clearly writes in Sinhala or Tamil.
"""


@router.post("/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest) -> ChatResponse:
    if not is_gemini_configured():
        raise HTTPException(
            status_code=503,
            detail=(
                "AI is not configured on the backend. Set GEMINI_API_KEY in "
                "backend/.env and restart the API."
            ),
        )

    settings = get_settings()
    client = get_gemini_client()

    context_lines = [
        f"{key.replace('_', ' ')}: {value}"
        for key, value in payload.context.items()
        if value and key in {"district", "ds_division", "gn_division", "crops", "space_type", "area"}
    ]
    context_block = ""
    if context_lines:
        context_block = "\nFarmer context (may be incomplete):\n" + "\n".join(context_lines)

    contents: list[types.Content] = []
    for turn in payload.history[-12:]:
        role = "user" if turn.role == "user" else "model"
        contents.append(types.Content(role=role, parts=[types.Part(text=turn.content)]))
    contents.append(
        types.Content(
            role="user",
            parts=[types.Part(text=payload.message + context_block)],
        )
    )

    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.4,
                max_output_tokens=700,
            ),
        )
    except Exception as exc:  # network/quota/model errors must not leak secrets
        raise HTTPException(
            status_code=502,
            detail="The AI service could not answer right now. Please try again shortly.",
        ) from exc

    reply = (getattr(response, "text", None) or "").strip()
    if not reply:
        raise HTTPException(
            status_code=502,
            detail="The AI service returned an empty answer. Please try again.",
        )

    return ChatResponse(reply=reply, model=settings.gemini_model, disclaimer=DISCLAIMER)
