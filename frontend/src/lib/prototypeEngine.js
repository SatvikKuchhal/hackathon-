function inferDueDate(text) {
  const lower = text.toLowerCase();
  const today = new Date();
  if (/\b(kal|tomorrow)\b/.test(lower)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  const weekdays = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };
  for (const [name, target] of Object.entries(weekdays)) {
    if (lower.includes(name)) {
      let delta = (target - today.getDay() + 7) % 7;
      if (delta === 0 || lower.includes(`next ${name}`)) delta += 7;
      const d = new Date(today);
      d.setDate(d.getDate() + delta);
      return d.toISOString().slice(0, 10);
    }
  }
  return null;
}

export function extractVisitLocally(transcript, roleHint = 'general') {
  const text = (transcript || '').trim();
  const lower = text.toLowerCase();

  let role = ['fmcg', 'pharma', 'insurance', 'general'].includes(roleHint)
    ? roleHint
    : 'general';
  if (role === 'general') {
    if (/clinic|doctor|dr\.|pharma|sample|patient|stockist/.test(lower)) {
      role = 'pharma';
    } else if (/claim|survey|policy|fir|\brc\b|insurance|bumper|workshop/.test(lower)) {
      role = 'insurance';
    } else if (/store|carton|order|payment|oil|atta|invoice|discount/.test(lower)) {
      role = 'fmcg';
    }
  }

  let clientName = null;
  const businessMatch = text.match(
    /(?:^|\b(?:aaj|met|visited)\s+)([A-Z][A-Za-z0-9.&'\s]{1,36}?(?:Store|Clinic|Motors|Enterprises|Traders|Hospital|Pharmacy|Agency|Mart))/i
  );
  const doctorMatch = text.match(/\b(Dr\.?\s+[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  const genericMatch = text.match(
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:se mila|ji se mila|visit kiya)\b/
  );
  if (businessMatch) {
    clientName = businessMatch[1].replace(/^(?:aaj|met|visited)\s+/i, '').trim();
  } else if (doctorMatch) clientName = doctorMatch[1].trim();
  else if (genericMatch) clientName = genericMatch[1].trim();

  const orderItems = [];
  const itemRegex =
    /\b(\d+)\s*(cartons?|packs?|boxes?|units?|pieces?|pcs|bottles?|kg|litres?|ltr)\s+(?:of\s+)?([A-Za-z0-9][A-Za-z0-9\s-]{1,28}?)(?=\s+(?:ka|ki|ke|aur|and|order|diya|,|\.)|$)/gi;
  let m;
  while ((m = itemRegex.exec(text)) !== null) {
    orderItems.push({
      qty: `${m[1]} ${m[2].toLowerCase()}`,
      item: m[3].trim().replace(/\b\w/g, (c) => c.toUpperCase()),
    });
  }

  const sentences = text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);

  const promises = sentences
    .filter((s) =>
      /bola|promise|payment|mil jayega|aa jayega|bhej denge|try karenge|submit|will pay/.test(
        s.toLowerCase()
      )
    )
    .map((s) => s.replace(/\.$/, ''))
    .slice(0, 4);

  const risks = sentences
    .filter((s) => {
      const sl = s.toLowerCase();
      return (
        !/exact amount/.test(sl) &&
        /competitor|discount|objection|complain|problem|issue|missing|pending|hold|delay|nahi/.test(
          sl
        )
      );
    })
    .map((s) => s.replace(/\.$/, ''))
    .slice(0, 4);

  const nextActionSentence = sentences.find((s) =>
    /bhej|confirm|follow|remind|collect|update dena|call karna|share|send/.test(
      s.toLowerCase()
    )
  );
  const nextAction = nextActionSentence ? nextActionSentence.replace(/\.$/, '') : null;

  const dueDate = inferDueDate(text);

  const flags = [];
  if (!clientName) flags.push('Client name not clearly detected');
  if (
    lower.includes('payment') &&
    !/(?:₹|\brs\.?\b|\binr\b|\brupaye\b|\brupees\b|\d{3,})/.test(lower)
  ) {
    flags.push('Payment amount not mentioned');
  }
  if (!dueDate && /payment|follow|pending|next|baad/.test(lower)) {
    flags.push('Exact due date not specified');
  }
  flags.push('Local prototype extraction (connect FastAPI + Groq/Gemini for full LLM accuracy)');

  const negHits = (
    lower.match(/angry|cancel|refund|complaint|bad|dispute|hold/g) || []
  ).length;
  const posHits = (
    lower.match(/order|positive|accha|confirm|agreed|happy|repeat|done/g) || []
  ).length;
  const sentiment =
    negHits > posHits ? 'negative' : posHits > 0 ? 'positive' : 'neutral';

  const visitTypeMap = {
    fmcg: 'Order & Payment Follow-up',
    pharma: 'Doctor Detailing Visit',
    insurance: 'Claim Survey & Verification',
    general: 'Field Visit',
  };

  const clientLabel = clientName || 'the client';
  const summaryParts = [`Visited ${clientLabel} (${role.toUpperCase()}).`];
  if (orderItems.length > 0) {
    summaryParts.push(
      `Order/items noted: ${orderItems.map((o) => `${o.qty} ${o.item}`).join(', ')}.`
    );
  }
  if (promises.length > 0) {
    summaryParts.push(`${promises.length} promise(s) recorded.`);
  }
  if (risks.length > 0) {
    summaryParts.push(`${risks.length} risk/objection(s) flagged for manager review.`);
  }

  return {
    id: `visit_${Date.now().toString(36)}`,
    created_at: new Date().toISOString().slice(0, 19),
    role,
    transcript: text,
    language_detected: 'hinglish',
    client_name: clientName,
    visit_type: visitTypeMap[role],
    summary: summaryParts.join(' '),
    promises,
    order_items: orderItems,
    risks_or_objections: risks,
    next_action: nextAction,
    due_date: dueDate,
    sentiment,
    confidence_flags: flags,
    follow_up_message_hi_en: `Namaste ${clientName || 'ji'}, aaj milkar accha laga! Aapki visit details note kar li gayi hain. ${
      nextAction ? `Agla step: ${nextAction}.` : 'Jaldi follow-up share karte hain.'
    } Dhanyavaad!`,
    follow_up_message_en: `Hi ${clientName || 'there'}, great speaking with you today! We have logged our visit notes. ${
      nextAction ? `Next step: ${nextAction}.` : 'We will follow up shortly.'
    }`,
  };
}

export function buildManagerSummary(visits) {
  const total = visits.length;
  if (total === 0) {
    return {
      total_visits: 0,
      open_promises_count: 0,
      flagged_risks_count: 0,
      missing_info_count: 0,
      sentiment_breakdown: { positive: 0, neutral: 0, negative: 0 },
      executive_brief:
        'No field visits recorded yet. Record a conversation or load a sample to generate the manager briefing.',
      priority_risks: [],
      upcoming_actions: [],
      highlights: [],
    };
  }

  const sentiment = { positive: 0, neutral: 0, negative: 0 };
  let openPromises = 0;
  let missingInfo = 0;
  const risks = [];
  const actions = [];
  const highlights = [];

  for (const v of visits) {
    const s = ['positive', 'neutral', 'negative'].includes(v.sentiment)
      ? v.sentiment
      : 'neutral';
    sentiment[s] += 1;

    const client = v.client_name || 'Unnamed Client';
    openPromises += (v.promises || []).length;
    missingInfo += (v.confidence_flags || []).length;

    for (const r of v.risks_or_objections || []) {
      risks.push(`${client}: ${r}`);
    }
    if (v.next_action) {
      actions.push(
        `${client}: ${v.next_action}${v.due_date ? ` (Due: ${v.due_date})` : ''}`
      );
    }
    highlights.push(`${client} — ${v.summary}`);
  }

  let brief = `Across ${total} recorded field visit(s), reps logged ${openPromises} promise(s), ${risks.length} risk/objection(s), and ${missingInfo} missing-info flag(s). Overall sentiment: ${sentiment.positive} positive, ${sentiment.neutral} neutral, ${sentiment.negative} negative.`;
  if (risks.length > 0) {
    brief += ` Top priority alert: ${risks[0]}.`;
  }

  return {
    total_visits: total,
    open_promises_count: openPromises,
    flagged_risks_count: risks.length,
    missing_info_count: missingInfo,
    sentiment_breakdown: sentiment,
    executive_brief: brief,
    priority_risks: risks.slice(0, 6),
    upcoming_actions: actions.slice(0, 6),
    highlights: highlights.slice(0, 6),
  };
}
