const axios = require('axios');
const Provider = require('../models/Provider');
const Application = require('../models/Application');
const Category = require('../models/Category');
const asyncHandler = require('../utils/asyncHandler');
const {
  calculateProfileCompletion,
  validateSubmissionReadiness,
} = require('../utils/profileCompletion');

function buildDeterministicProviderReply({ message, user, provider, application, completion, readiness, categories }) {
  const q = message.toLowerCase();
  const status = application?.status || 'Draft';
  const docs = application?.documents || [];
  const hasId = docs.some((d) => d.docType === 'identity_proof');
  const hasAddr = docs.some((d) => d.docType === 'address_proof');

  const suggestions = [
    'Check my submission readiness',
    'Which documents are required?',
    'How can I improve my profile?',
    'Explain my application status',
  ];

  if (q.includes('reject') || q.includes('remark') || q.includes('feedback')) {
    if (status === 'Rejected') {
      return {
        reply: `Your application currently has status **Rejected**. Administrator remarks:\n\n> "${
          application.reviewRemarks || 'No specific remark text was recorded.'
        }"\n\nNext steps: Open **Onboarding Wizard**, update any flagged details or upload corrected documents in **Step 5**, and click **Resubmit Application** in **Step 6**. (Note: Only human administrators can approve or reject applications.)`,
        suggestions: ['Which documents are required?', 'Check my submission readiness'],
      };
    }
    return {
      reply: `Your application status is currently **${status}**. There are no active rejection remarks right now.`,
      suggestions,
    };
  }

  if (q.includes('document') || q.includes('upload') || q.includes('pdf') || q.includes('checklist')) {
    return {
      reply: `**Document Checklist Status:**\n- Government Identity Proof: ${
        hasId ? 'Uploaded (pending/under admin verification)' : 'Missing (Required)'
      }\n- Address Verification Proof: ${
        hasAddr ? 'Uploaded (pending/under admin verification)' : 'Missing (Required)'
      }\n- Total files uploaded: ${docs.length}\n\nAllowed formats: PDF, JPG, JPEG, and PNG (max 10 MB each). All verification documents are stored privately and reviewed only by authorized administrators.`,
      suggestions: ['Check my submission readiness', 'How can I improve my profile?'],
    };
  }

  if (q.includes('ready') || q.includes('submit') || q.includes('missing') || q.includes('status')) {
    if (readiness.isReady) {
      return {
        reply: `Your profile completion is **${completion}%** and all mandatory fields and required documents are present. Current status: **${status}**.${
          status === 'Draft'
            ? ' You can submit your application in **Step 6: Review & Submission**.'
            : status === 'Rejected'
            ? ' You can resubmit your updated application in **Step 6**.'
            : ' No edits are needed while an administrator reviews your submission.'
        }`,
        suggestions: ['How can I improve my profile?', 'Explain my application status'],
      };
    }

    return {
      reply: `Your profile completion is **${completion}%** (Status: **${status}**). Before submitting, complete these remaining mandatory items:\n${readiness.missing
        .map((m) => `- ${m}`)
        .join('\n')}`,
      suggestions: ['Which documents are required?', 'How can I improve my profile?'],
    };
  }

  if (q.includes('improve') || q.includes('tip') || q.includes('profile') || q.includes('bio')) {
    const tips = [];
    if (!provider?.profilePhoto?.url) tips.push('Upload a clear profile photo in Step 1.');
    if (!provider?.biography || provider.biography.length < 60) {
      tips.push('Expand your biography to 60+ characters highlighting specializations and safety standards.');
    }
    if (!provider?.certifications?.length) {
      tips.push('Add relevant licenses or certifications in Step 2 and upload supporting PDFs in Step 5.');
    }
    if (!provider?.services?.length) {
      tips.push('List concrete services with transparent pricing in Step 3.');
    }
    if (tips.length === 0) {
      tips.push('Your profile already covers key details—keep your availability hours and service radius up to date.');
    }

    return {
      reply: `**Suggested Profile Improvements for ${user.name}:**\n${tips
        .map((t) => `- ${t}`)
        .join('\n')}\n\nAvailable platform categories (${categories.length}): ${categories
        .slice(0, 6)
        .map((c) => c.name)
        .join(', ')}.`,
      suggestions: ['Check my submission readiness', 'Which documents are required?'],
    };
  }

  return {
    reply: `Hi ${user.name}! Your profile is **${completion}% complete** and your application status is **${status}**. ${
      readiness.isReady
        ? 'All mandatory onboarding requirements are met.'
        : `You still have ${readiness.missing.length} mandatory item(s) remaining: ${readiness.missing
            .slice(0, 3)
            .join(', ')}.`
    }\n\nAsk me about document requirements, submission readiness, rejection remarks, or profile improvements.`,
    suggestions,
  };
}

function buildDeterministicAdminReply({ message, stats }) {
  const q = message.toLowerCase();
  const suggestions = [
    'Summarize current queue workload',
    'What checks are required before approval?',
    'How does document security work?',
  ];

  if (q.includes('queue') || q.includes('pending') || q.includes('workload') || q.includes('summary')) {
    return {
      reply: `**Live Administration Queue Summary:**\n- Pending Applications: **${stats.pending}**\n- Under Review: **${stats.underReview}**\n- Approved Providers: **${stats.approved}**\n- Rejected Applications: **${stats.rejected}**\n- Drafts: **${stats.draft}**\n\nTip: Use **Applications Queue** or bulk selection in **Provider Directory** to move Pending applications to Under Review.`,
      suggestions,
    };
  }

  if (q.includes('approv') || q.includes('reject') || q.includes('check')) {
    return {
      reply: `Before approving any provider, ServiceHub enforces:\n1. Complete personal, business, service, and location fields.\n2. Uploaded **Identity Proof** and **Address Proof** documents.\n3. Mandatory remarks (>= 10 characters) for any rejection.\n\nRemember: AI never approves, rejects, or verifies document authenticity—only authorized administrators can make review decisions after inspecting documents.`,
      suggestions,
    };
  }

  return {
    reply: `Hello Administrator! There are currently **${stats.pending} Pending** and **${stats.underReview} Under Review** applications. You can ask me for queue summaries, compliance rules, or CSV export guidance.`,
    suggestions,
  };
}

const assist = asyncHandler(async (req, res) => {
  const { message, language, contextPage } = req.validatedBody;
  const isAdmin = req.user.role === 'admin';

  let fallbackResult;
  let groundingContext = '';

  if (isAdmin) {
    const counts = await Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const map = { Draft: 0, Pending: 0, 'Under Review': 0, Approved: 0, Rejected: 0 };
    for (const c of counts) {
      if (map[c._id] !== undefined) map[c._id] = c.count;
    }
    const stats = {
      draft: map.Draft,
      pending: map.Pending,
      underReview: map['Under Review'],
      approved: map.Approved,
      rejected: map.Rejected,
    };
    fallbackResult = buildDeterministicAdminReply({ message, stats });
    groundingContext = `Role: Admin. Page: ${contextPage}. Queue stats: ${JSON.stringify(stats)}.`;
  } else {
    const [provider, categories] = await Promise.all([
      Provider.findOne({ userId: req.user._id }),
      Category.find({ isActive: true }).select('name').sort({ sortOrder: 1 }),
    ]);
    const application = provider
      ? await Application.findOne({ providerId: provider._id })
      : null;

    const completion = calculateProfileCompletion(req.user, provider, application);
    const readiness = validateSubmissionReadiness(req.user, provider, application);

    fallbackResult = buildDeterministicProviderReply({
      message,
      user: req.user,
      provider,
      application,
      completion,
      readiness,
      categories,
    });

    groundingContext = `Role: Provider (${req.user.name}). Page: ${contextPage}. Status: ${
      application?.status || 'Draft'
    }. Completion: ${completion}%. Missing: ${readiness.missing.join('; ') || 'None'}. RejectionRemarks: ${
      application?.reviewRemarks || 'None'
    }. DocumentCount: ${application?.documents?.length || 0}.`;
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (geminiApiKey && !geminiApiKey.startsWith('your_')) {
    try {
      const systemPrompt = [
        'You are the ServiceHub Onboarding & Compliance Assistant.',
        `Respond in ${language}. Keep responses concise, structured, and helpful.`,
        'CRITICAL SAFETY RULES:',
        '1. Never approve or reject an application or claim you have changed application status.',
        '2. Never claim an uploaded document is authentic or verified; only state whether a file is recorded as uploaded.',
        '3. Ground all status/missing-item statements strictly in the provided Context.',
        `Context: ${groundingContext}`,
      ].join('\n');

      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiApiKey
        )}`,
        {
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: message }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
        },
        { timeout: 12000 }
      );

      const text =
        response.data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text)
          .filter(Boolean)
          .join('\n') || '';

      if (text.trim()) {
        return res.status(200).json({
          success: true,
          data: {
            reply: text.trim(),
            suggestions: fallbackResult.suggestions,
            mode: 'llm',
          },
        });
      }
    } catch (err) {
      console.warn('[ai] External LLM unavailable, using deterministic fallback:', err.message);
    }
  }

  return res.status(200).json({
    success: true,
    data: {
      reply: fallbackResult.reply,
      suggestions: fallbackResult.suggestions,
      mode: 'rule-based',
    },
  });
});

module.exports = {
  assist,
};
