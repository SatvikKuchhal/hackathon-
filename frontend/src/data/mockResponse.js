export const SAMPLE_VISITS = [
  {
    id: 'sample_fmcg_001',
    created_at: '2026-12-20T09:45:00',
    role: 'fmcg',
    transcript:
      'Aaj Sharma General Store se mila. Unhone bola pending payment next Friday tak aa jayega, lekin exact amount confirm nahi kiya. Iske alawa 20 carton cooking oil aur 10 carton atta ka repeat order diya hai. Unhone complain kiya ki ek competitor 5% extra discount offer kar raha hai. Kal morning tak invoice bhej kar delivery slot confirm karna hai.',
    language_detected: 'hinglish',
    client_name: 'Sharma General Store',
    visit_type: 'Payment Follow-up & Repeat Order',
    summary:
      'Met Sharma General Store to follow up on pending payment (promised by next Friday) and booked a repeat order of 20 cartons cooking oil and 10 cartons atta. Flagged competitor discount pressure.',
    promises: ['Clear pending payment by next Friday'],
    order_items: [
      { item: 'Cooking Oil', qty: '20 cartons' },
      { item: 'Atta', qty: '10 cartons' },
    ],
    risks_or_objections: ['Competitor offering 5% higher discount'],
    next_action: 'Send invoice copy and confirm delivery slot tomorrow morning',
    due_date: '2026-12-27',
    sentiment: 'positive',
    confidence_flags: ['Pending payment amount not mentioned'],
    follow_up_message_hi_en:
      'Namaste Sharma ji, aaj milkar accha laga! Aapka 20 carton cooking oil aur 10 carton atta ka order note kar liya hai. Pending payment next Friday tak confirm kar dijiyega, aur hum kal subah invoice & delivery slot share kar denge. Dhanyavaad!',
    follow_up_message_en:
      'Hi Sharma ji, great meeting you today! We have noted your order for 20 cartons of cooking oil and 10 cartons of atta. Please confirm the pending payment amount and we will share the invoice and delivery slot tomorrow morning.',
  },
  {
    id: 'sample_pharma_002',
    created_at: '2026-12-20T10:15:00',
    role: 'pharma',
    transcript:
      'Dr. Mehta Clinic visit kiya. Unko Cardiocare 10mg ke 12 sample packs diye aur naye clinical brochure share kiye. Doctor sahab response accha tha, unhone bola next week se 20 patients ke liye try karenge. Objection ye tha ki pharmacy stockist ke paas regular availability nahi rehti. Monday tak nearby stockist se supply confirm karke doctor ko WhatsApp update dena hai.',
    language_detected: 'hinglish',
    client_name: 'Dr. Mehta Clinic',
    visit_type: 'Doctor Detailing & Sample Drop',
    summary:
      'Completed detailing visit at Dr. Mehta Clinic with 12 sample packs of Cardiocare 10mg. Doctor agreed to evaluate on patients next week, pending reliable stockist availability.',
    promises: ['Evaluate Cardiocare 10mg for ~20 patients starting next week'],
    order_items: [{ item: 'Cardiocare 10mg Sample Packs', qty: '12 packs' }],
    risks_or_objections: ['Inconsistent product availability at nearby pharmacy stockist'],
    next_action: 'Confirm inventory with local stockist and update Dr. Mehta on Monday',
    due_date: '2026-12-21',
    sentiment: 'positive',
    confidence_flags: [],
    follow_up_message_hi_en:
      'Namaste Dr. Mehta, aaj samay dene ke liye dhanyavaad! Cardiocare 10mg ke 12 sample packs aur clinical brochure share kar diye hain. Main Monday tak nearby stockist availability confirm karke aapko update karta hoon.',
    follow_up_message_en:
      'Hello Dr. Mehta, thank you for your time today! We dropped 12 sample packs of Cardiocare 10mg along with the clinical brochure. I will confirm availability with the nearby stockist and update you by Monday.',
  },
  {
    id: 'sample_insurance_003',
    created_at: '2026-12-20T10:35:00',
    role: 'insurance',
    transcript:
      'Verma Motors workshop par claim survey complete kiya. Vehicle rear bumper aur left headlight damage hai, rough estimate lagbhag 45,000 rupaye. Policy holder Mr. Verma ne bola garage estimate mil gaya hai lekin FIR copy aur updated RC abhi pending hain. Claim hold par hai jab tak documents submit nahi hote. Customer ko reminder bhejna hai aur Friday se pehle documents collect karne hain.',
    language_detected: 'hinglish',
    client_name: 'Verma Motors (Mr. Verma)',
    visit_type: 'Motor Claim Survey',
    summary:
      'Inspected damaged vehicle (rear bumper and left headlight, est. ₹45,000) at Verma Motors. Claim is currently on hold due to missing FIR copy and updated RC.',
    promises: ['Customer to submit pending FIR copy and updated RC before Friday'],
    order_items: [],
    risks_or_objections: [
      'Claim on hold: missing FIR copy and updated RC',
      'Estimated repair cost ₹45,000 needs document verification',
    ],
    next_action: 'Send document checklist reminder and collect FIR + RC before Friday',
    due_date: '2026-12-25',
    sentiment: 'neutral',
    confidence_flags: [
      'Policy number not mentioned',
      'Repair estimate is approximate (₹45,000)',
    ],
    follow_up_message_hi_en:
      'Namaste Verma ji, aapke vehicle survey ka kaam Verma Motors par complete ho gaya hai. Claim process aage badhane ke liye kripya FIR copy aur updated RC Friday se pehle bhej dijiye. Dhanyavaad!',
    follow_up_message_en:
      'Hi Mr. Verma, we completed your vehicle survey at Verma Motors. To proceed with your claim approval, please share the pending FIR copy and updated RC before Friday. Thank you!',
  },
];
