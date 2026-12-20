from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class OrderItem(BaseModel):
    item: str
    qty: str


class VisitReport(BaseModel):
    id: str
    created_at: str
    role: Literal["fmcg", "pharma", "insurance", "general"] = "general"
    transcript: str
    language_detected: str = "hinglish"
    client_name: str | None = None
    visit_type: str = "Field Visit"
    summary: str
    promises: list[str] = Field(default_factory=list)
    order_items: list[OrderItem] = Field(default_factory=list)
    risks_or_objections: list[str] = Field(default_factory=list)
    next_action: str | None = None
    due_date: str | None = None
    sentiment: Literal["positive", "neutral", "negative"] = "neutral"
    confidence_flags: list[str] = Field(default_factory=list)
    follow_up_message_hi_en: str = ""
    follow_up_message_en: str = ""


class ManagerSummary(BaseModel):
    total_visits: int
    open_promises_count: int
    flagged_risks_count: int
    missing_info_count: int
    sentiment_breakdown: dict[str, int]
    executive_brief: str
    priority_risks: list[str]
    upcoming_actions: list[str]
    highlights: list[str]
