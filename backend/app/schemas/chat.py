from typing import Literal

from pydantic import BaseModel, Field


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatTurn] = Field(default_factory=list)
    lang: str = Field(default="en", max_length=8)
    context: dict[str, str] = Field(default_factory=dict)


class ChatResponse(BaseModel):
    reply: str
    model: str
    disclaimer: str
