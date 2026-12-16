const Case = require('../models/case');
const Consultation = require('../models/Consultation');
const { resolvedStatuses } = require('../services/caseProgress');
const { listWithProgress } = require('../services/caseView');

async function getDashboard(req, res) {
  try {
    // protect sets req.user after checking the login cookie.
    const userId = req.user._id;

    const active = { user: userId, status: { $nin: resolvedStatuses } };
    const review = { user: userId, status: 'needs_review' };
    const latest = { updatedAt: -1, _id: -1 };
    const preview = 'title category status updatedAt';

    // Use the same filter for the count and the next appointment.
    const now = new Date();
    const upcomingFilter = {
      user: userId,
      status: 'scheduled',
      scheduledAt: { $gt: now },
    };

    const [activeCases, resolvedCases, needsAttention, recent, reviewCase,
      upcomingConsultations, appointment] = await Promise.all([
      Case.countDocuments(active),
      Case.countDocuments({ user: userId, status: { $in: resolvedStatuses } }),
      Case.countDocuments(review),
      Case.find({ user: userId }).select(preview).sort(latest).limit(3).lean(),
      Case.findOne(review).select(preview).sort(latest).lean(),
      Consultation.countDocuments(upcomingFilter),
      Consultation.findOne(upcomingFilter)
        .sort({ scheduledAt: 1, _id: 1 })
        .select('scheduledAt durationMinutes lawyer case')
        .populate('lawyer', 'name')
        .lean(),
    ]);

    const totalCases = activeCases + resolvedCases;
    const nextConsultation = appointment ? {
      _id: appointment._id, scheduledAt: appointment.scheduledAt,
      durationMinutes: appointment.durationMinutes, lawyer: appointment.lawyer,
    } : null;

    // Highlight a review first, then the next appointment, then a recent active case.
    let focus = reviewCase;
    if (!focus && appointment?.case) {
      focus = await Case.findOne({ ...active, _id: appointment.case }).select(preview + ' checklist').lean();
    }
    if (!focus && activeCases) {
      focus = await Case.findOne(active).select(preview + ' checklist').sort(latest).lean();
    }
    // Load booking information once, even if the priority case is outside the top three.
    const views = await listWithProgress(userId, focus ? [...recent, focus] : recent, now);
    const featured = focus ? views.pop() : null;
    const recentCases = views.map(item => ({
      _id: item._id, title: item.title, category: item.category,
      status: item.progress.stage, updatedAt: item.updatedAt,
    }));
    const nextStep = featured ? {
      caseId: featured._id, title: featured.title, category: featured.category,
      stage: featured.progress.stage, message: featured.progress.nextStep,
    } : null;

    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      success: true,
      dashboard: {
        totalCases,
        activeCases,
        resolvedCases,
        needsAttention,
        nextStep,
        upcomingConsultations,
        recentCases,
        nextConsultation,
      },
    });
  } catch (error) {
    console.error('Dashboard error:', error.name, error.code);
    return res.status(500).json({
      success: false,
      message: 'Unable to load your dashboard. Please try again.',
    });
  }
}

module.exports = { getDashboard };
